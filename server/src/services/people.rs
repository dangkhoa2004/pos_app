use super::{hash_password, AuditService, NONE};
use crate::error::{AppError, AppResult};
use crate::models::{
    optional, required, AuditAction, Customer, CustomerInput, Employee, EmployeeInput, ListQuery,
    ListResponse, Role,
};
use crate::repositories::{CustomerRepository, EmployeeRepository, RoleRepository};

/// Customers, employees and roles.
pub struct PeopleService {
    customers: CustomerRepository,
    employees: EmployeeRepository,
    roles: RoleRepository,
    audit: AuditService,
}

fn check_email(email: &Option<String>) -> AppResult<()> {
    match email {
        Some(e) if !e.contains('@') || e.starts_with('@') || e.ends_with('@') => {
            Err(AppError::bad_request("Email không hợp lệ"))
        }
        _ => Ok(()),
    }
}

fn check_phone(phone: &Option<String>) -> AppResult<()> {
    match phone {
        Some(p) if !p.chars().all(|c| c.is_ascii_digit() || " +.-".contains(c)) => {
            Err(AppError::bad_request("Số điện thoại chỉ gồm chữ số"))
        }
        _ => Ok(()),
    }
}

impl PeopleService {
    pub fn new(
        customers: CustomerRepository,
        employees: EmployeeRepository,
        roles: RoleRepository,
        audit: AuditService,
    ) -> Self {
        Self {
            customers,
            employees,
            roles,
            audit,
        }
    }

    // ---- Customers -----------------------------------------------------------------------

    pub async fn customers(&self, query: &ListQuery) -> AppResult<ListResponse<Customer>> {
        self.customers.list(query).await
    }

    pub async fn customer(&self, id: i32) -> AppResult<Customer> {
        self.customers.find(id).await
    }

    fn clean_customer(input: CustomerInput) -> AppResult<CustomerInput> {
        let input = CustomerInput {
            name: required(&input.name, "Tên khách hàng")?,
            phone: optional(&input.phone),
            email: optional(&input.email),
            address: optional(&input.address),
            version: input.version,
        };
        check_phone(&input.phone)?;
        check_email(&input.email)?;
        Ok(input)
    }

    pub async fn create_customer(
        &self,
        input: CustomerInput,
        actor: &Employee,
    ) -> AppResult<Customer> {
        let input = Self::clean_customer(input)?;
        let id = self.customers.create(&input).await?;
        let created = self.customers.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Insert,
                "customers",
                Some(id),
                NONE,
                Some(&created),
            )
            .await;
        Ok(created)
    }

    pub async fn update_customer(
        &self,
        id: i32,
        input: CustomerInput,
        actor: &Employee,
    ) -> AppResult<Customer> {
        let input = Self::clean_customer(input)?;
        let before = self.customers.find(id).await?;
        let version = input.version.unwrap_or(before.version);
        self.customers.update(id, &input, version).await?;
        let after = self.customers.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Update,
                "customers",
                Some(id),
                Some(&before),
                Some(&after),
            )
            .await;
        Ok(after)
    }

    pub async fn delete_customer(&self, id: i32, actor: &Employee) -> AppResult<()> {
        let before = self.customers.find(id).await?;
        if before.invoice_count > 0 {
            return Err(AppError::Conflict(format!(
                "Khách hàng đã có {} hóa đơn nên không thể xóa",
                before.invoice_count
            )));
        }
        self.customers.delete(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Delete,
                "customers",
                Some(id),
                Some(&before),
                NONE,
            )
            .await;
        Ok(())
    }

    // ---- Employees -----------------------------------------------------------------------

    pub async fn roles(&self) -> AppResult<Vec<Role>> {
        self.roles.list().await
    }

    pub async fn employees(&self) -> AppResult<Vec<Employee>> {
        self.employees.list().await
    }

    pub async fn employee(&self, id: i32) -> AppResult<Employee> {
        self.employees.find(id).await
    }

    async fn clean_employee(&self, input: EmployeeInput) -> AppResult<EmployeeInput> {
        let username = required(&input.username, "Tên đăng nhập")?;
        if username.contains(char::is_whitespace) {
            return Err(AppError::bad_request(
                "Tên đăng nhập không được có khoảng trắng",
            ));
        }
        if let Some(r) = input.role_id {
            self.roles.find(r).await?;
        }
        let input = EmployeeInput {
            name: required(&input.name, "Họ tên")?,
            username,
            password: input.password.filter(|p| !p.is_empty()),
            role_id: input.role_id,
            phone: optional(&input.phone),
            email: optional(&input.email),
        };
        if input
            .password
            .as_ref()
            .is_some_and(|p| p.chars().count() < 6)
        {
            return Err(AppError::bad_request("Mật khẩu phải có ít nhất 6 ký tự"));
        }
        check_phone(&input.phone)?;
        check_email(&input.email)?;
        Ok(input)
    }

    pub async fn create_employee(
        &self,
        input: EmployeeInput,
        actor: &Employee,
    ) -> AppResult<Employee> {
        let input = self.clean_employee(input).await?;
        let password = input
            .password
            .as_deref()
            .ok_or_else(|| AppError::bad_request("Hãy đặt mật khẩu cho nhân viên mới"))?;
        let id = self
            .employees
            .create(&input, &hash_password(password)?)
            .await?;
        let created = self.employees.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Insert,
                "employees",
                Some(id),
                NONE,
                Some(&created),
            )
            .await;
        Ok(created)
    }

    pub async fn update_employee(
        &self,
        id: i32,
        input: EmployeeInput,
        actor: &Employee,
    ) -> AppResult<Employee> {
        let input = self.clean_employee(input).await?;
        let before = self.employees.find(id).await?;
        let new_role = match input.role_id {
            Some(r) => Some(self.roles.find(r).await?),
            None => None,
        };
        let stays_admin = new_role.is_some_and(|r| r.name.eq_ignore_ascii_case("admin"));
        if before.is_admin() && !stays_admin && self.employees.count_admins().await? <= 1 {
            return Err(AppError::Conflict(
                "Phải còn ít nhất một quản trị viên".into(),
            ));
        }
        self.employees.update(id, &input).await?;
        if let Some(p) = &input.password {
            self.employees.set_password(id, &hash_password(p)?).await?;
        }
        let after = self.employees.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Update,
                "employees",
                Some(id),
                Some(&before),
                Some(&after),
            )
            .await;
        Ok(after)
    }

    pub async fn delete_employee(&self, id: i32, actor: &Employee) -> AppResult<()> {
        if id == actor.id {
            return Err(AppError::Conflict(
                "Bạn không thể tự xóa tài khoản đang đăng nhập".into(),
            ));
        }
        let before = self.employees.find(id).await?;
        if before.is_admin() && self.employees.count_admins().await? <= 1 {
            return Err(AppError::Conflict(
                "Phải còn ít nhất một quản trị viên".into(),
            ));
        }
        self.employees.delete(id).await.map_err(|e| match e {
            e if e.is_foreign_key() => AppError::Conflict(
                "Nhân viên đã lập hóa đơn hoặc có lịch sử thao tác nên không thể xóa".into(),
            ),
            other => other,
        })?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Delete,
                "employees",
                Some(id),
                Some(&before),
                NONE,
            )
            .await;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_contact_fields() {
        assert!(check_email(&Some("a@b.vn".into())).is_ok());
        assert!(check_email(&Some("ab.vn".into())).is_err());
        assert!(check_email(&None).is_ok());
        assert!(check_phone(&Some("0901 234 567".into())).is_ok());
        assert!(check_phone(&Some("09abc".into())).is_err());
    }
}
