use super::repository;
use crate::error::{AppError, AppResult};
use crate::models::{
    Customer, CustomerInput, Employee, EmployeeInput, ListQuery, ListResponse, Role,
};
use sqlx::{MySql, QueryBuilder};

repository!(
    /// `customers`, with how many invoices each has and how much they spent.
    CustomerRepository
);

const CUSTOMER_SELECT: &str = "SELECT c.id, COALESCE(c.name, '') AS name, c.phone, c.email, \
    c.address, COALESCE(c.version, 1) AS version, \
    (SELECT COUNT(*) FROM invoices i WHERE i.customer_id = c.id) AS invoice_count, \
    (SELECT COALESCE(SUM(i.total), 0) FROM invoices i WHERE i.customer_id = c.id) AS total_spent \
    FROM customers c";

impl CustomerRepository {
    fn filter<'a>(qb: &mut QueryBuilder<'a, MySql>, search: &'a Option<String>) {
        if let Some(s) = search {
            qb.push(" WHERE (c.name LIKE ")
                .push_bind(s)
                .push(" OR c.phone LIKE ")
                .push_bind(s)
                .push(" OR c.email LIKE ")
                .push_bind(s)
                .push(")");
        }
    }

    pub async fn list(&self, query: &ListQuery) -> AppResult<ListResponse<Customer>> {
        let search = query.search();
        let mut count = QueryBuilder::<MySql>::new("SELECT COUNT(*) FROM customers c");
        Self::filter(&mut count, &search);
        let total: i64 = count.build_query_scalar().fetch_one(&self.pool).await?;

        let mut qb = QueryBuilder::<MySql>::new(CUSTOMER_SELECT);
        Self::filter(&mut qb, &search);
        qb.push(" ORDER BY c.name LIMIT ")
            .push_bind(query.limit())
            .push(" OFFSET ")
            .push_bind(query.offset());
        let items = qb.build_query_as().fetch_all(&self.pool).await?;
        Ok(ListResponse::new(items, total))
    }

    pub async fn find(&self, id: i32) -> AppResult<Customer> {
        let sql = format!("{CUSTOMER_SELECT} WHERE c.id = ?");
        sqlx::query_as(&sql)
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or_else(|| AppError::not_found("khách hàng"))
    }

    pub async fn create(&self, input: &CustomerInput) -> AppResult<i32> {
        let r = sqlx::query(
            "INSERT INTO customers (name, phone, email, address, version) VALUES (?, ?, ?, ?, 1)",
        )
        .bind(&input.name)
        .bind(&input.phone)
        .bind(&input.email)
        .bind(&input.address)
        .execute(&self.pool)
        .await?;
        Ok(r.last_insert_id() as i32)
    }

    pub async fn update(&self, id: i32, input: &CustomerInput, version: i32) -> AppResult<()> {
        let r = sqlx::query(
            "UPDATE customers SET name = ?, phone = ?, email = ?, address = ?, \
             version = COALESCE(version, 1) + 1 WHERE id = ? AND COALESCE(version, 1) = ?",
        )
        .bind(&input.name)
        .bind(&input.phone)
        .bind(&input.email)
        .bind(&input.address)
        .bind(id)
        .bind(version)
        .execute(&self.pool)
        .await?;
        if r.rows_affected() == 0 {
            self.find(id).await?;
            return Err(AppError::Conflict(
                "Khách hàng vừa được người khác sửa. Hãy tải lại rồi thử lại.".into(),
            ));
        }
        Ok(())
    }

    pub async fn delete(&self, id: i32) -> AppResult<()> {
        sqlx::query("DELETE FROM customers WHERE id = ?")
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }
}

repository!(
    /// `employees` joined with `roles`. Password hashes never leave this repository.
    EmployeeRepository
);

const EMPLOYEE_SELECT: &str = "SELECT e.id, COALESCE(e.name, '') AS name, \
    COALESCE(e.username, '') AS username, e.role_id, r.name AS role_name, e.phone, e.email \
    FROM employees e LEFT JOIN roles r ON r.id = e.role_id";

impl EmployeeRepository {
    pub async fn list(&self) -> AppResult<Vec<Employee>> {
        let sql = format!("{EMPLOYEE_SELECT} ORDER BY e.name");
        Ok(sqlx::query_as(&sql).fetch_all(&self.pool).await?)
    }

    pub async fn find(&self, id: i32) -> AppResult<Employee> {
        let sql = format!("{EMPLOYEE_SELECT} WHERE e.id = ?");
        sqlx::query_as(&sql)
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or_else(|| AppError::not_found("nhân viên"))
    }

    /// The employee and the stored password (a hash, or plain text from the old Java app).
    pub async fn find_credentials(&self, username: &str) -> AppResult<Option<(Employee, String)>> {
        let sql = format!("{EMPLOYEE_SELECT} WHERE e.username = ?");
        let Some(employee) = sqlx::query_as::<_, Employee>(&sql)
            .bind(username)
            .fetch_optional(&self.pool)
            .await?
        else {
            return Ok(None);
        };
        let password = self.password_of(employee.id).await?;
        Ok(Some((employee, password)))
    }

    pub async fn password_of(&self, id: i32) -> AppResult<String> {
        let password: Option<String> =
            sqlx::query_scalar("SELECT COALESCE(password, '') FROM employees WHERE id = ?")
                .bind(id)
                .fetch_optional(&self.pool)
                .await?;
        password.ok_or_else(|| AppError::not_found("nhân viên"))
    }

    pub async fn set_password(&self, id: i32, hash: &str) -> AppResult<()> {
        sqlx::query("UPDATE employees SET password = ? WHERE id = ?")
            .bind(hash)
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn create(&self, input: &EmployeeInput, hash: &str) -> AppResult<i32> {
        let r = sqlx::query(
            "INSERT INTO employees (name, username, password, role_id, phone, email) \
             VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(&input.name)
        .bind(&input.username)
        .bind(hash)
        .bind(input.role_id)
        .bind(&input.phone)
        .bind(&input.email)
        .execute(&self.pool)
        .await?;
        Ok(r.last_insert_id() as i32)
    }

    pub async fn update(&self, id: i32, input: &EmployeeInput) -> AppResult<()> {
        sqlx::query(
            "UPDATE employees SET name = ?, username = ?, role_id = ?, phone = ?, email = ? \
             WHERE id = ?",
        )
        .bind(&input.name)
        .bind(&input.username)
        .bind(input.role_id)
        .bind(&input.phone)
        .bind(&input.email)
        .bind(id)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn delete(&self, id: i32) -> AppResult<()> {
        sqlx::query("DELETE FROM employees WHERE id = ?")
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn count_admins(&self) -> AppResult<i64> {
        Ok(sqlx::query_scalar(
            "SELECT COUNT(*) FROM employees e JOIN roles r ON r.id = e.role_id \
             WHERE LOWER(r.name) = 'admin'",
        )
        .fetch_one(&self.pool)
        .await?)
    }
}

repository!(
    /// `roles`
    RoleRepository
);

impl RoleRepository {
    pub async fn list(&self) -> AppResult<Vec<Role>> {
        Ok(
            sqlx::query_as("SELECT id, COALESCE(name, '') AS name FROM roles ORDER BY id")
                .fetch_all(&self.pool)
                .await?,
        )
    }

    pub async fn find(&self, id: i32) -> AppResult<Role> {
        sqlx::query_as("SELECT id, COALESCE(name, '') AS name FROM roles WHERE id = ?")
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or_else(|| AppError::not_found("chức vụ"))
    }
}

repository!(
    /// `user_sessions`: one row per login; the token is the bearer credential.
    SessionRepository
);

impl SessionRepository {
    pub async fn create(
        &self,
        employee_id: i32,
        token: &str,
        device_info: Option<&str>,
    ) -> AppResult<()> {
        sqlx::query(
            "INSERT INTO user_sessions (employee_id, session_token, ip_address, device_info) \
             VALUES (?, ?, '127.0.0.1', ?)",
        )
        .bind(employee_id)
        .bind(token)
        .bind(device_info)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    /// The employee behind a token that is not logged out and not older than `max_hours`.
    pub async fn employee_for(&self, token: &str, max_hours: i64) -> AppResult<Option<i32>> {
        Ok(sqlx::query_scalar(
            "SELECT employee_id FROM user_sessions WHERE session_token = ? \
             AND logout_time IS NULL AND login_time > NOW() - INTERVAL ? HOUR",
        )
        .bind(token)
        .bind(max_hours)
        .fetch_optional(&self.pool)
        .await?
        .flatten())
    }

    pub async fn close(&self, token: &str) -> AppResult<()> {
        sqlx::query("UPDATE user_sessions SET logout_time = NOW() WHERE session_token = ?")
            .bind(token)
            .execute(&self.pool)
            .await?;
        Ok(())
    }
}
