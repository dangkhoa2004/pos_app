use serde::{Deserialize, Serialize};

/// Every list endpoint answers with this shape.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ListResponse<T> {
    pub items: Vec<T>,
    pub total: i64,
}

impl<T> ListResponse<T> {
    pub fn new(items: Vec<T>, total: i64) -> Self {
        Self { items, total }
    }

    /// For short lists that are never paged: the total is the length.
    pub fn all(items: Vec<T>) -> Self {
        let total = items.len() as i64;
        Self { items, total }
    }
}

/// `?q=&page=&pageSize=` shared by searchable lists.
#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListQuery {
    pub q: Option<String>,
    pub page: Option<i64>,
    pub page_size: Option<i64>,
}

impl ListQuery {
    pub const MAX_PAGE_SIZE: i64 = 200;

    pub fn search(&self) -> Option<String> {
        self.q
            .as_deref()
            .map(str::trim)
            .filter(|q| !q.is_empty())
            .map(|q| format!("%{q}%"))
    }

    pub fn limit(&self) -> i64 {
        self.page_size.unwrap_or(50).clamp(1, Self::MAX_PAGE_SIZE)
    }

    pub fn offset(&self) -> i64 {
        (self.page.unwrap_or(1).max(1) - 1) * self.limit()
    }
}

/// Trims a required text field and rejects it when empty.
pub fn required(value: &str, label: &str) -> Result<String, crate::AppError> {
    let v = value.trim();
    if v.is_empty() {
        Err(crate::AppError::bad_request(format!(
            "{label} không được để trống"
        )))
    } else {
        Ok(v.to_owned())
    }
}

/// Trims an optional text field; blank becomes `None`.
pub fn optional(value: &Option<String>) -> Option<String> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_owned)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn list_query_pages() {
        let q = ListQuery {
            q: Some("  cà phê ".into()),
            page: Some(3),
            page_size: Some(20),
        };
        assert_eq!(q.search().as_deref(), Some("%cà phê%"));
        assert_eq!(q.limit(), 20);
        assert_eq!(q.offset(), 40);
        let d = ListQuery::default();
        assert_eq!(d.search(), None);
        assert_eq!((d.limit(), d.offset()), (50, 0));
        let big = ListQuery {
            page_size: Some(10_000),
            page: Some(-4),
            ..Default::default()
        };
        assert_eq!((big.limit(), big.offset()), (200, 0));
    }

    #[test]
    fn text_helpers() {
        assert!(required("   ", "Tên").is_err());
        assert_eq!(required(" A ", "Tên").unwrap(), "A");
        assert_eq!(optional(&Some("  ".into())), None);
        assert_eq!(optional(&Some(" x ".into())), Some("x".into()));
    }
}
