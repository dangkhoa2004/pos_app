use super::AuditService;
use crate::error::{AppError, AppResult};
use crate::models::{AuditAction, ChangePasswordRequest, Employee, LoginRequest, LoginResponse};
use crate::repositories::{EmployeeRepository, SessionRepository};
use argon2::password_hash::{
    rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString,
};
use argon2::Argon2;
use rand::RngCore;

pub fn hash_password(password: &str) -> AppResult<String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| AppError::Internal(format!("cannot hash password: {e}")))
}

/// Checks a password against what is stored. Accounts created by the old Java app keep their
/// password in plain text; those still log in, and `needs_upgrade` tells the caller to rehash.
pub fn verify_password(password: &str, stored: &str) -> (bool, bool) {
    match PasswordHash::new(stored) {
        Ok(hash) => (
            Argon2::default()
                .verify_password(password.as_bytes(), &hash)
                .is_ok(),
            false,
        ),
        Err(_) => {
            let ok = !stored.is_empty() && stored == password;
            (ok, ok)
        }
    }
}

fn new_token() -> String {
    let mut bytes = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut bytes);
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

pub struct AuthService {
    employees: EmployeeRepository,
    sessions: SessionRepository,
    audit: AuditService,
    session_hours: i64,
}

impl AuthService {
    pub fn new(
        employees: EmployeeRepository,
        sessions: SessionRepository,
        audit: AuditService,
        session_hours: i64,
    ) -> Self {
        Self {
            employees,
            sessions,
            audit,
            session_hours,
        }
    }

    pub async fn login(
        &self,
        req: &LoginRequest,
        device: Option<&str>,
    ) -> AppResult<LoginResponse> {
        let wrong = || AppError::bad_request("Sai tên đăng nhập hoặc mật khẩu");
        let (employee, stored) = self
            .employees
            .find_credentials(req.username.trim())
            .await?
            .ok_or_else(wrong)?;
        let (ok, needs_upgrade) = verify_password(&req.password, &stored);
        if !ok {
            return Err(wrong());
        }
        if needs_upgrade {
            self.employees
                .set_password(employee.id, &hash_password(&req.password)?)
                .await?;
        }
        let token = new_token();
        self.sessions.create(employee.id, &token, device).await?;
        self.audit
            .record(
                Some(&employee),
                AuditAction::Login,
                "user_sessions",
                Some(employee.id),
                super::NONE,
                Some(&serde_json::json!({ "username": employee.username })),
            )
            .await;
        Ok(LoginResponse { token, employee })
    }

    /// The employee a bearer token belongs to, or 401.
    pub async fn authenticate(&self, token: &str) -> AppResult<Employee> {
        let id = self
            .sessions
            .employee_for(token, self.session_hours)
            .await?
            .ok_or(AppError::Unauthorized)?;
        self.employees
            .find(id)
            .await
            .map_err(|_| AppError::Unauthorized)
    }

    pub async fn logout(&self, token: &str, employee: &Employee) -> AppResult<()> {
        self.sessions.close(token).await?;
        self.audit
            .record(
                Some(employee),
                AuditAction::Logout,
                "user_sessions",
                Some(employee.id),
                super::NONE,
                super::NONE,
            )
            .await;
        Ok(())
    }

    pub async fn change_password(
        &self,
        employee: &Employee,
        req: &ChangePasswordRequest,
    ) -> AppResult<()> {
        let stored = self.employees.password_of(employee.id).await?;
        if !verify_password(&req.current_password, &stored).0 {
            return Err(AppError::bad_request("Mật khẩu hiện tại không đúng"));
        }
        if req.new_password.chars().count() < 6 {
            return Err(AppError::bad_request(
                "Mật khẩu mới phải có ít nhất 6 ký tự",
            ));
        }
        self.employees
            .set_password(employee.id, &hash_password(&req.new_password)?)
            .await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hashed_passwords_verify() {
        let hash = hash_password("secret1").unwrap();
        assert!(hash.starts_with("$argon2"));
        assert_eq!(verify_password("secret1", &hash), (true, false));
        assert_eq!(verify_password("wrong", &hash), (false, false));
    }

    #[test]
    fn legacy_plain_text_passwords_upgrade() {
        assert_eq!(verify_password("admin123", "admin123"), (true, true));
        assert_eq!(verify_password("x", "admin123"), (false, false));
        assert_eq!(verify_password("", ""), (false, false));
    }

    #[test]
    fn tokens_are_random_hex() {
        let (a, b) = (new_token(), new_token());
        assert_eq!(a.len(), 64);
        assert_ne!(a, b);
        assert!(a.chars().all(|c| c.is_ascii_hexdigit()));
    }
}
