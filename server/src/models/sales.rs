use chrono::{NaiveDate, NaiveDateTime};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

/// A table in the shop (`tables`). Named DiningTable to avoid clashing with SQL's TABLE.
#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct DiningTable {
    pub id: i32,
    pub name: String,
    pub status: String,
    pub created_at: Option<NaiveDateTime>,
    pub updated_at: Option<NaiveDateTime>,
}

pub const TABLE_STATUSES: [&str; 3] = ["available", "occupied", "reserved"];

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiningTableInput {
    pub name: String,
    #[serde(default = "default_table_status")]
    pub status: String,
}

fn default_table_status() -> String {
    "available".into()
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Discount {
    pub id: i32,
    pub code: String,
    pub description: Option<String>,
    pub discount_type: String,
    pub value: Decimal,
    pub start_date: Option<NaiveDateTime>,
    pub end_date: Option<NaiveDateTime>,
    pub active: bool,
}

impl Discount {
    /// Active, and today is inside the date range (open ends allowed).
    pub fn is_usable_at(&self, now: NaiveDateTime) -> bool {
        self.active
            && self.start_date.is_none_or(|s| s <= now)
            && self.end_date.is_none_or(|e| e >= now)
    }

    /// Amount taken off a subtotal, never more than the subtotal.
    pub fn amount_for(&self, subtotal: Decimal) -> Decimal {
        let raw = if self.discount_type == "percent" {
            (subtotal * self.value / Decimal::ONE_HUNDRED).round_dp(0)
        } else {
            self.value
        };
        raw.clamp(Decimal::ZERO, subtotal)
    }
}

pub const DISCOUNT_TYPES: [&str; 2] = ["percent", "amount"];

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscountInput {
    pub code: String,
    #[serde(default)]
    pub description: Option<String>,
    pub discount_type: String,
    pub value: Decimal,
    #[serde(default)]
    pub start_date: Option<NaiveDateTime>,
    #[serde(default)]
    pub end_date: Option<NaiveDateTime>,
    #[serde(default = "default_true")]
    pub active: bool,
}

fn default_true() -> bool {
    true
}

pub const PAYMENT_METHODS: [&str; 5] = ["cash", "card", "momo", "zalo", "vnpay"];

/// One row of the invoice list.
#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Invoice {
    pub id: i32,
    pub customer_id: Option<i32>,
    pub customer_name: Option<String>,
    pub employee_id: Option<i32>,
    pub employee_name: Option<String>,
    pub table_id: Option<i32>,
    pub table_name: Option<String>,
    pub discount_id: Option<i32>,
    pub discount_code: Option<String>,
    pub total: Decimal,
    pub item_count: i64,
    pub payment_method: Option<String>,
    pub created_at: Option<NaiveDateTime>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct InvoiceItem {
    pub id: i32,
    pub product_id: Option<i32>,
    pub product_name: Option<String>,
    pub barcode: Option<String>,
    pub quantity: i32,
    pub unit_price: Decimal,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Payment {
    pub id: i32,
    pub method: String,
    pub amount: Decimal,
    pub paid_at: Option<NaiveDateTime>,
    pub note: Option<String>,
}

/// An invoice with its lines, payments and the amounts behind its total.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InvoiceDetail {
    #[serde(flatten)]
    pub invoice: Invoice,
    /// Display number, for example `INV-000012`, built from the invoice prefix setting.
    pub code: String,
    pub subtotal: Decimal,
    pub discount_amount: Decimal,
    pub tax_amount: Decimal,
    pub items: Vec<InvoiceItem>,
    pub payments: Vec<Payment>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InvoiceQuery {
    /// Invoice number or customer name/phone.
    pub q: Option<String>,
    pub from: Option<NaiveDate>,
    pub to: Option<NaiveDate>,
    pub employee_id: Option<i32>,
    pub customer_id: Option<i32>,
    pub page: Option<i64>,
    pub page_size: Option<i64>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CheckoutLine {
    pub product_id: i32,
    pub quantity: i32,
    /// Overrides the catalogue price for this sale ("đổi giá bán hàng").
    #[serde(default)]
    pub unit_price: Option<Decimal>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CheckoutRequest {
    #[serde(default)]
    pub customer_id: Option<i32>,
    #[serde(default)]
    pub table_id: Option<i32>,
    #[serde(default)]
    pub discount_code: Option<String>,
    pub items: Vec<CheckoutLine>,
    pub payment_method: String,
    /// Money handed over by the customer; must cover the total.
    pub amount_received: Decimal,
    #[serde(default)]
    pub note: Option<String>,
}

/// Totals for a cart, computed by the server so the screen and the invoice always agree.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CartQuote {
    pub subtotal: Decimal,
    pub discount_amount: Decimal,
    pub tax_rate: Decimal,
    pub tax_amount: Decimal,
    pub total: Decimal,
    pub discount: Option<Discount>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QuoteRequest {
    pub items: Vec<CheckoutLine>,
    #[serde(default)]
    pub discount_code: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CheckoutResponse {
    pub invoice: InvoiceDetail,
    pub change: Decimal,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RefundQuery {
    /// Put the sold quantities back in stock (default true).
    pub restock: Option<bool>,
}
