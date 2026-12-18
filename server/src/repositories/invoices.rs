use super::repository;
use crate::error::{AppError, AppResult};
use crate::models::{Invoice, InvoiceItem, InvoiceQuery, ListQuery, ListResponse, Payment};
use rust_decimal::Decimal;
use sqlx::{MySql, QueryBuilder};

repository!(
    /// `invoices`, `invoice_items` and `payments`.
    InvoiceRepository
);

/// A sale ready to be written. Prices and totals were already computed by the service.
#[derive(Debug, Clone)]
pub struct NewSale {
    pub customer_id: Option<i32>,
    pub employee_id: i32,
    pub table_id: Option<i32>,
    pub discount_id: Option<i32>,
    pub total: Decimal,
    pub lines: Vec<NewSaleLine>,
    pub payment_method: String,
    pub payment_note: Option<String>,
}

#[derive(Debug, Clone)]
pub struct NewSaleLine {
    pub product_id: i32,
    pub name: String,
    pub quantity: i32,
    pub unit_price: Decimal,
}

const INVOICE_SELECT: &str = "SELECT i.id, i.customer_id, c.name AS customer_name, \
    i.employee_id, e.name AS employee_name, i.table_id, t.name AS table_name, \
    i.discount_id, d.code AS discount_code, COALESCE(i.total, 0) AS total, \
    (SELECT CAST(COALESCE(SUM(ii.quantity), 0) AS SIGNED) FROM invoice_items ii \
       WHERE ii.invoice_id = i.id) AS item_count, \
    (SELECT CAST(p.method AS CHAR) FROM payments p WHERE p.invoice_id = i.id \
       ORDER BY p.id LIMIT 1) AS payment_method, \
    i.created_at \
    FROM invoices i \
    LEFT JOIN customers c ON c.id = i.customer_id \
    LEFT JOIN employees e ON e.id = i.employee_id \
    LEFT JOIN tables t ON t.id = i.table_id \
    LEFT JOIN discounts d ON d.id = i.discount_id";

/// `INV-000012`, `#12` or `12` all mean invoice 12.
fn invoice_number(q: &str) -> Option<i32> {
    let digits: String = q
        .trim()
        .trim_start_matches(|c: char| !c.is_ascii_digit())
        .chars()
        .take_while(char::is_ascii_digit)
        .collect();
    let rest = q.trim().trim_start_matches(|c: char| !c.is_ascii_digit());
    (digits.len() == rest.len())
        .then(|| digits.parse().ok())
        .flatten()
}

impl InvoiceRepository {
    fn filters<'a>(
        qb: &mut QueryBuilder<'a, MySql>,
        query: &'a InvoiceQuery,
        search: &'a Option<String>,
    ) {
        qb.push(" WHERE 1 = 1");
        if let Some(s) = search {
            qb.push(" AND (c.name LIKE ")
                .push_bind(s)
                .push(" OR c.phone LIKE ")
                .push_bind(s);
            if let Some(n) = query.q.as_deref().and_then(invoice_number) {
                qb.push(" OR i.id = ").push_bind(n);
            }
            qb.push(")");
        }
        if let Some(from) = query.from {
            qb.push(" AND DATE(i.created_at) >= ").push_bind(from);
        }
        if let Some(to) = query.to {
            qb.push(" AND DATE(i.created_at) <= ").push_bind(to);
        }
        if let Some(e) = query.employee_id {
            qb.push(" AND i.employee_id = ").push_bind(e);
        }
        if let Some(c) = query.customer_id {
            qb.push(" AND i.customer_id = ").push_bind(c);
        }
    }

    pub async fn list(&self, query: &InvoiceQuery) -> AppResult<ListResponse<Invoice>> {
        let paging = ListQuery {
            q: query.q.clone(),
            page: query.page,
            page_size: query.page_size,
        };
        let search = paging.search();
        let mut count = QueryBuilder::<MySql>::new(
            "SELECT COUNT(*) FROM invoices i LEFT JOIN customers c ON c.id = i.customer_id",
        );
        Self::filters(&mut count, query, &search);
        let total: i64 = count.build_query_scalar().fetch_one(&self.pool).await?;

        let mut qb = QueryBuilder::<MySql>::new(INVOICE_SELECT);
        Self::filters(&mut qb, query, &search);
        qb.push(" ORDER BY i.created_at DESC, i.id DESC LIMIT ")
            .push_bind(paging.limit())
            .push(" OFFSET ")
            .push_bind(paging.offset());
        let items = qb.build_query_as().fetch_all(&self.pool).await?;
        Ok(ListResponse::new(items, total))
    }

    pub async fn find(&self, id: i32) -> AppResult<Invoice> {
        let sql = format!("{INVOICE_SELECT} WHERE i.id = ?");
        sqlx::query_as(&sql)
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or_else(|| AppError::not_found("hóa đơn"))
    }

    pub async fn items(&self, invoice_id: i32) -> AppResult<Vec<InvoiceItem>> {
        Ok(sqlx::query_as(
            "SELECT ii.id, ii.product_id, p.name AS product_name, p.barcode, \
             COALESCE(ii.quantity, 0) AS quantity, COALESCE(ii.unit_price, 0) AS unit_price \
             FROM invoice_items ii LEFT JOIN products p ON p.id = ii.product_id \
             WHERE ii.invoice_id = ? ORDER BY ii.id",
        )
        .bind(invoice_id)
        .fetch_all(&self.pool)
        .await?)
    }

    pub async fn payments(&self, invoice_id: i32) -> AppResult<Vec<Payment>> {
        Ok(sqlx::query_as(
            "SELECT id, CAST(COALESCE(method, 'cash') AS CHAR) AS method, \
             COALESCE(amount, 0) AS amount, paid_at, note \
             FROM payments WHERE invoice_id = ? ORDER BY id",
        )
        .bind(invoice_id)
        .fetch_all(&self.pool)
        .await?)
    }

    /// Writes the invoice, its lines and its payment, and takes the goods out of stock.
    /// Everything happens in one transaction: if any product is short, nothing is saved.
    pub async fn create_sale(&self, sale: &NewSale) -> AppResult<i32> {
        let mut tx = self.pool.begin().await?;

        for line in &sale.lines {
            let taken = sqlx::query(
                "UPDATE products SET quantity = COALESCE(quantity, 0) - ?, \
                 version = COALESCE(version, 1) + 1 \
                 WHERE id = ? AND COALESCE(quantity, 0) >= ?",
            )
            .bind(line.quantity)
            .bind(line.product_id)
            .bind(line.quantity)
            .execute(&mut *tx)
            .await?;
            if taken.rows_affected() == 0 {
                return Err(AppError::bad_request(format!(
                    "Không đủ hàng: {} chỉ còn ít hơn {} trong kho",
                    line.name, line.quantity
                )));
            }
        }

        let invoice_id = sqlx::query(
            "INSERT INTO invoices (customer_id, employee_id, table_id, discount_id, total, version) \
             VALUES (?, ?, ?, ?, ?, 1)",
        )
        .bind(sale.customer_id)
        .bind(sale.employee_id)
        .bind(sale.table_id)
        .bind(sale.discount_id)
        .bind(sale.total)
        .execute(&mut *tx)
        .await?
        .last_insert_id() as i32;

        for line in &sale.lines {
            sqlx::query(
                "INSERT INTO invoice_items (invoice_id, product_id, quantity, unit_price) \
                 VALUES (?, ?, ?, ?)",
            )
            .bind(invoice_id)
            .bind(line.product_id)
            .bind(line.quantity)
            .bind(line.unit_price)
            .execute(&mut *tx)
            .await?;
        }

        sqlx::query("INSERT INTO payments (invoice_id, method, amount, note) VALUES (?, ?, ?, ?)")
            .bind(invoice_id)
            .bind(&sale.payment_method)
            .bind(sale.total)
            .bind(&sale.payment_note)
            .execute(&mut *tx)
            .await?;

        tx.commit().await?;
        Ok(invoice_id)
    }

    /// Removes an invoice. With `restock`, the sold goods go back into stock as a stock-in
    /// entry ("trả hàng"), so the movement stays visible in the stock history.
    pub async fn delete(&self, id: i32, restock: bool, note: &str) -> AppResult<()> {
        let mut tx = self.pool.begin().await?;
        if restock {
            let lines: Vec<(Option<i32>, i32)> = sqlx::query_as(
                "SELECT product_id, COALESCE(quantity, 0) FROM invoice_items WHERE invoice_id = ?",
            )
            .bind(id)
            .fetch_all(&mut *tx)
            .await?;
            for (product_id, quantity) in lines {
                let Some(product_id) = product_id else {
                    continue;
                };
                sqlx::query(
                    "UPDATE products SET quantity = COALESCE(quantity, 0) + ?, \
                     version = COALESCE(version, 1) + 1 WHERE id = ?",
                )
                .bind(quantity)
                .bind(product_id)
                .execute(&mut *tx)
                .await?;
                sqlx::query("INSERT INTO stock_in (product_id, quantity, note) VALUES (?, ?, ?)")
                    .bind(product_id)
                    .bind(quantity)
                    .bind(note)
                    .execute(&mut *tx)
                    .await?;
            }
        }
        for sql in [
            "DELETE FROM payments WHERE invoice_id = ?",
            "DELETE FROM invoice_items WHERE invoice_id = ?",
            "DELETE FROM invoices WHERE id = ?",
        ] {
            sqlx::query(sql).bind(id).execute(&mut *tx).await?;
        }
        tx.commit().await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::invoice_number;

    #[test]
    fn parses_invoice_numbers() {
        assert_eq!(invoice_number("INV-000012"), Some(12));
        assert_eq!(invoice_number("#7"), Some(7));
        assert_eq!(invoice_number("15"), Some(15));
        assert_eq!(invoice_number("Nguyễn"), None);
        assert_eq!(invoice_number("12abc"), None);
    }
}
