use super::repository;
use crate::error::AppResult;
use crate::models::{AuditAction, AuditLog, AuditQuery, ListQuery, ListResponse};
use sqlx::{MySql, QueryBuilder};

repository!(
    /// `audit_logs`
    AuditRepository
);

impl AuditRepository {
    pub async fn insert(
        &self,
        employee_id: Option<i32>,
        action: AuditAction,
        table: &str,
        record_id: Option<i32>,
        old_data: Option<String>,
        new_data: Option<String>,
    ) -> AppResult<()> {
        sqlx::query(
            "INSERT INTO audit_logs (employee_id, action_type, table_name, record_id, old_data, new_data) \
             VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(employee_id)
        .bind(action.as_str())
        .bind(table)
        .bind(record_id)
        .bind(old_data)
        .bind(new_data)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    fn filters<'a>(qb: &mut QueryBuilder<'a, MySql>, q: &'a AuditQuery) {
        qb.push(" WHERE 1 = 1");
        if let Some(a) = &q.action_type {
            qb.push(" AND a.action_type = ").push_bind(a);
        }
        if let Some(t) = &q.table_name {
            qb.push(" AND a.table_name = ").push_bind(t);
        }
        if let Some(e) = q.employee_id {
            qb.push(" AND a.employee_id = ").push_bind(e);
        }
        if let Some(from) = q.from {
            qb.push(" AND DATE(a.action_time) >= ").push_bind(from);
        }
        if let Some(to) = q.to {
            qb.push(" AND DATE(a.action_time) <= ").push_bind(to);
        }
    }

    pub async fn list(&self, query: &AuditQuery) -> AppResult<ListResponse<AuditLog>> {
        let paging = ListQuery {
            q: None,
            page: query.page,
            page_size: query.page_size,
        };
        let mut count = QueryBuilder::<MySql>::new("SELECT COUNT(*) FROM audit_logs a");
        Self::filters(&mut count, query);
        let total: i64 = count.build_query_scalar().fetch_one(&self.pool).await?;

        let mut qb = QueryBuilder::<MySql>::new(
            "SELECT a.id, a.employee_id, e.name AS employee_name, \
             CAST(COALESCE(a.action_type, 'UPDATE') AS CHAR) AS action_type, a.table_name, \
             a.record_id, COALESCE(a.action_time, a.created_at) AS action_time, a.old_data, a.new_data \
             FROM audit_logs a LEFT JOIN employees e ON e.id = a.employee_id",
        );
        Self::filters(&mut qb, query);
        qb.push(" ORDER BY a.id DESC LIMIT ")
            .push_bind(paging.limit())
            .push(" OFFSET ")
            .push_bind(paging.offset());
        let items = qb.build_query_as().fetch_all(&self.pool).await?;
        Ok(ListResponse::new(items, total))
    }
}
