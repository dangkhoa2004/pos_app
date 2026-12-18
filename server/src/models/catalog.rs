use chrono::NaiveDateTime;
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub id: i32,
    pub name: String,
    pub description: String,
    pub product_count: i64,
    pub created_at: Option<NaiveDateTime>,
    pub updated_at: Option<NaiveDateTime>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryInput {
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Product {
    pub id: i32,
    pub barcode: Option<String>,
    pub name: String,
    pub price: Decimal,
    pub quantity: i32,
    pub image_path: Option<String>,
    pub category_id: Option<i32>,
    pub category_name: Option<String>,
    pub created_at: Option<NaiveDateTime>,
    pub version: i32,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProductInput {
    #[serde(default)]
    pub barcode: Option<String>,
    pub name: String,
    pub price: Decimal,
    #[serde(default)]
    pub quantity: i32,
    #[serde(default)]
    pub image_path: Option<String>,
    #[serde(default)]
    pub category_id: Option<i32>,
    /// Required on update: the version the client edited. A mismatch means someone else saved first.
    #[serde(default)]
    pub version: Option<i32>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProductQuery {
    pub q: Option<String>,
    pub category_id: Option<i32>,
    /// Only products with at most this many in stock.
    pub max_quantity: Option<i32>,
    pub page: Option<i64>,
    pub page_size: Option<i64>,
}

/// `in` = nhập kho, `out` = xuất kho.
#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct StockMovement {
    pub id: i32,
    pub kind: String,
    pub product_id: Option<i32>,
    pub product_name: Option<String>,
    pub quantity: i32,
    pub note: Option<String>,
    pub created_at: Option<NaiveDateTime>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StockInput {
    pub product_id: i32,
    pub quantity: i32,
    #[serde(default)]
    pub note: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StockQuery {
    /// `in`, `out`, or both when absent.
    pub kind: Option<String>,
    pub product_id: Option<i32>,
    pub page: Option<i64>,
    pub page_size: Option<i64>,
}
