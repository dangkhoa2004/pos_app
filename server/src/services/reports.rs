use crate::error::{AppError, AppResult};
use crate::models::{ReportQuery, ReportSummary};
use crate::repositories::ReportRepository;
use chrono::{Duration, Local};
use rust_decimal::Decimal;

/// Products at or under this quantity count as "sắp hết hàng".
pub const LOW_STOCK: i32 = 10;

pub struct ReportService {
    repo: ReportRepository,
}

impl ReportService {
    pub fn new(repo: ReportRepository) -> Self {
        Self { repo }
    }

    /// Sales figures between two dates (inclusive). Defaults to the last 30 days.
    pub async fn summary(&self, query: &ReportQuery) -> AppResult<ReportSummary> {
        let to = query.to.unwrap_or_else(|| Local::now().date_naive());
        let from = query.from.unwrap_or(to - Duration::days(29));
        if from > to {
            return Err(AppError::bad_request(
                "Ngày bắt đầu phải trước ngày kết thúc",
            ));
        }
        let totals = self.repo.totals(from, to).await?;
        let (customer_count, product_count, low_stock_count) = self.repo.counts(LOW_STOCK).await?;
        let average_order = if totals.invoice_count > 0 {
            (totals.revenue / Decimal::from(totals.invoice_count)).round_dp(0)
        } else {
            Decimal::ZERO
        };
        Ok(ReportSummary {
            from,
            to,
            revenue: totals.revenue,
            invoice_count: totals.invoice_count,
            average_order,
            items_sold: totals.items_sold,
            customer_count,
            product_count,
            low_stock_count,
            revenue_by_day: self.repo.revenue_by_day(from, to).await?,
            top_products: self.repo.top_products(from, to, 5).await?,
            revenue_by_category: self.repo.revenue_by_category(from, to).await?,
            payment_methods: self.repo.payment_methods(from, to).await?,
        })
    }
}
