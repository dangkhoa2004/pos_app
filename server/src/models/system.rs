use chrono::{NaiveDate, NaiveDateTime};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub store_name: String,
    pub address: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub logo_path: Option<String>,
    pub tax_rate: Decimal,
    pub currency: String,
    pub invoice_prefix: String,
    pub printer_name: Option<String>,
    pub default_language: String,
    pub backup_path: Option<String>,
    #[serde(default, skip_deserializing)]
    pub updated_at: Option<NaiveDateTime>,
}

impl Settings {
    pub fn invoice_code(&self, id: i32) -> String {
        format!("{}{:06}", self.invoice_prefix, id)
    }
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct AuditLog {
    pub id: i32,
    pub employee_id: Option<i32>,
    pub employee_name: Option<String>,
    pub action_type: String,
    pub table_name: Option<String>,
    pub record_id: Option<i32>,
    pub action_time: Option<NaiveDateTime>,
    pub old_data: Option<String>,
    pub new_data: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditQuery {
    pub action_type: Option<String>,
    pub table_name: Option<String>,
    pub employee_id: Option<i32>,
    pub from: Option<NaiveDate>,
    pub to: Option<NaiveDate>,
    pub page: Option<i64>,
    pub page_size: Option<i64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AuditAction {
    Insert,
    Update,
    Delete,
    Login,
    Logout,
}

impl AuditAction {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Insert => "INSERT",
            Self::Update => "UPDATE",
            Self::Delete => "DELETE",
            Self::Login => "LOGIN",
            Self::Logout => "LOGOUT",
        }
    }
}

#[derive(Debug, Default, Deserialize)]
pub struct ReportQuery {
    pub from: Option<NaiveDate>,
    pub to: Option<NaiveDate>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReportSummary {
    pub from: NaiveDate,
    pub to: NaiveDate,
    pub revenue: Decimal,
    pub invoice_count: i64,
    pub average_order: Decimal,
    pub items_sold: i64,
    pub customer_count: i64,
    pub product_count: i64,
    pub low_stock_count: i64,
    pub revenue_by_day: Vec<DailyRevenue>,
    pub top_products: Vec<TopProduct>,
    pub revenue_by_category: Vec<CategoryRevenue>,
    pub payment_methods: Vec<PaymentMethodTotal>,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct DailyRevenue {
    pub date: NaiveDate,
    pub revenue: Decimal,
    pub invoices: i64,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct TopProduct {
    pub product_id: i32,
    pub name: String,
    pub quantity: i64,
    pub revenue: Decimal,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct CategoryRevenue {
    pub name: String,
    pub revenue: Decimal,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct PaymentMethodTotal {
    pub method: String,
    pub amount: Decimal,
    pub count: i64,
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::Discount;

    fn dec(v: i64) -> Decimal {
        Decimal::from(v)
    }

    fn discount(kind: &str, value: i64) -> Discount {
        Discount {
            id: 1,
            code: "X".into(),
            description: None,
            discount_type: kind.into(),
            value: dec(value),
            start_date: None,
            end_date: None,
            active: true,
        }
    }

    #[test]
    fn discount_amounts() {
        assert_eq!(discount("percent", 10).amount_for(dec(55000)), dec(5500));
        assert_eq!(discount("amount", 20000).amount_for(dec(15000)), dec(15000));
        assert_eq!(discount("amount", 5000).amount_for(dec(15000)), dec(5000));
    }

    #[test]
    fn discount_dates() {
        let now = chrono::NaiveDate::from_ymd_opt(2026, 12, 18)
            .unwrap()
            .and_hms_opt(10, 0, 0)
            .unwrap();
        let mut d = discount("percent", 10);
        assert!(d.is_usable_at(now));
        d.end_date = Some(now - chrono::Duration::days(1));
        assert!(!d.is_usable_at(now));
        d.end_date = None;
        d.active = false;
        assert!(!d.is_usable_at(now));
    }

    #[test]
    fn invoice_code_is_padded() {
        let s = Settings {
            store_name: "S".into(),
            address: None,
            phone: None,
            email: None,
            logo_path: None,
            tax_rate: Decimal::TEN,
            currency: "VND".into(),
            invoice_prefix: "INV-".into(),
            printer_name: None,
            default_language: "VI".into(),
            backup_path: None,
            updated_at: None,
        };
        assert_eq!(s.invoice_code(12), "INV-000012");
    }
}
