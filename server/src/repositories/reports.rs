use super::repository;
use crate::error::AppResult;
use crate::models::{CategoryRevenue, DailyRevenue, PaymentMethodTotal, TopProduct};
use chrono::NaiveDate;
use rust_decimal::Decimal;

repository!(
    /// Read-only aggregates for the dashboard and reports.
    ReportRepository
);

/// Raw totals for a date range; the service turns them into a `ReportSummary`.
pub struct RangeTotals {
    pub revenue: Decimal,
    pub invoice_count: i64,
    pub items_sold: i64,
}

impl ReportRepository {
    pub async fn totals(&self, from: NaiveDate, to: NaiveDate) -> AppResult<RangeTotals> {
        let (revenue, invoice_count): (Decimal, i64) = sqlx::query_as(
            "SELECT COALESCE(SUM(total), 0), COUNT(*) FROM invoices \
             WHERE DATE(created_at) BETWEEN ? AND ?",
        )
        .bind(from)
        .bind(to)
        .fetch_one(&self.pool)
        .await?;
        let items_sold: i64 = sqlx::query_scalar(
            "SELECT CAST(COALESCE(SUM(ii.quantity), 0) AS SIGNED) FROM invoice_items ii \
             JOIN invoices i ON i.id = ii.invoice_id WHERE DATE(i.created_at) BETWEEN ? AND ?",
        )
        .bind(from)
        .bind(to)
        .fetch_one(&self.pool)
        .await?;
        Ok(RangeTotals {
            revenue,
            invoice_count,
            items_sold,
        })
    }

    /// (customers, products, products at or under `low_stock`)
    pub async fn counts(&self, low_stock: i32) -> AppResult<(i64, i64, i64)> {
        Ok(sqlx::query_as(
            "SELECT (SELECT COUNT(*) FROM customers), (SELECT COUNT(*) FROM products), \
             (SELECT COUNT(*) FROM products WHERE COALESCE(quantity, 0) <= ?)",
        )
        .bind(low_stock)
        .fetch_one(&self.pool)
        .await?)
    }

    pub async fn revenue_by_day(
        &self,
        from: NaiveDate,
        to: NaiveDate,
    ) -> AppResult<Vec<DailyRevenue>> {
        Ok(sqlx::query_as(
            "SELECT DATE(created_at) AS date, COALESCE(SUM(total), 0) AS revenue, \
             COUNT(*) AS invoices FROM invoices WHERE DATE(created_at) BETWEEN ? AND ? \
             GROUP BY DATE(created_at) ORDER BY date",
        )
        .bind(from)
        .bind(to)
        .fetch_all(&self.pool)
        .await?)
    }

    pub async fn top_products(
        &self,
        from: NaiveDate,
        to: NaiveDate,
        limit: i64,
    ) -> AppResult<Vec<TopProduct>> {
        Ok(sqlx::query_as(
            "SELECT p.id AS product_id, COALESCE(p.name, '') AS name, \
             CAST(SUM(ii.quantity) AS SIGNED) AS quantity, \
             COALESCE(SUM(ii.quantity * ii.unit_price), 0) AS revenue \
             FROM invoice_items ii JOIN invoices i ON i.id = ii.invoice_id \
             JOIN products p ON p.id = ii.product_id \
             WHERE DATE(i.created_at) BETWEEN ? AND ? \
             GROUP BY p.id, p.name ORDER BY quantity DESC LIMIT ?",
        )
        .bind(from)
        .bind(to)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?)
    }

    pub async fn revenue_by_category(
        &self,
        from: NaiveDate,
        to: NaiveDate,
    ) -> AppResult<Vec<CategoryRevenue>> {
        Ok(sqlx::query_as(
            "SELECT COALESCE(c.name, 'Chưa phân loại') AS name, \
             COALESCE(SUM(ii.quantity * ii.unit_price), 0) AS revenue \
             FROM invoice_items ii JOIN invoices i ON i.id = ii.invoice_id \
             LEFT JOIN products p ON p.id = ii.product_id \
             LEFT JOIN categories c ON c.id = p.category_id \
             WHERE DATE(i.created_at) BETWEEN ? AND ? \
             GROUP BY c.name ORDER BY revenue DESC",
        )
        .bind(from)
        .bind(to)
        .fetch_all(&self.pool)
        .await?)
    }

    pub async fn payment_methods(
        &self,
        from: NaiveDate,
        to: NaiveDate,
    ) -> AppResult<Vec<PaymentMethodTotal>> {
        Ok(sqlx::query_as(
            "SELECT CAST(COALESCE(p.method, 'cash') AS CHAR) AS method, \
             COALESCE(SUM(p.amount), 0) AS amount, COUNT(*) AS count \
             FROM payments p JOIN invoices i ON i.id = p.invoice_id \
             WHERE DATE(i.created_at) BETWEEN ? AND ? \
             GROUP BY p.method ORDER BY amount DESC",
        )
        .bind(from)
        .bind(to)
        .fetch_all(&self.pool)
        .await?)
    }
}
