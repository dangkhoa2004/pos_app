use super::{AuditService, NONE};
use crate::error::{AppError, AppResult};
use crate::models::{
    optional, required, AuditAction, CartQuote, CheckoutLine, CheckoutRequest, CheckoutResponse,
    DiningTable, DiningTableInput, Discount, DiscountInput, Employee, Invoice, InvoiceDetail,
    InvoiceQuery, ListResponse, Product, QuoteRequest, DISCOUNT_TYPES, PAYMENT_METHODS,
    TABLE_STATUSES,
};
use crate::repositories::{
    CustomerRepository, DiningTableRepository, DiscountRepository, InvoiceRepository, NewSale,
    NewSaleLine, ProductRepository, SettingsRepository,
};
use rust_decimal::Decimal;
use std::collections::HashMap;

/// Tables, discounts, the checkout and invoices.
pub struct SalesService {
    products: ProductRepository,
    customers: CustomerRepository,
    tables: DiningTableRepository,
    discounts: DiscountRepository,
    invoices: InvoiceRepository,
    settings: SettingsRepository,
    audit: AuditService,
}

/// A cart line merged with its product, priced.
struct PricedLine {
    product: Product,
    quantity: i32,
    unit_price: Decimal,
}

/// 100000 → "100.000 ₫" (Vietnamese thousands separator, no decimals).
pub fn format_vnd(amount: Decimal) -> String {
    let n = amount.round_dp(0).to_string();
    let (sign, digits) = n.strip_prefix('-').map_or(("", n.as_str()), |d| ("-", d));
    let mut out = String::new();
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i) % 3 == 0 {
            out.push('.');
        }
        out.push(c);
    }
    format!("{sign}{out} ₫")
}

/// Cart arithmetic, kept free of I/O so it can be tested on its own.
pub fn compute_totals(
    subtotal: Decimal,
    discount: Option<&Discount>,
    tax_rate: Decimal,
) -> (Decimal, Decimal, Decimal) {
    let discount_amount = discount.map_or(Decimal::ZERO, |d| d.amount_for(subtotal));
    let taxable = subtotal - discount_amount;
    let tax_amount = (taxable * tax_rate / Decimal::ONE_HUNDRED).round_dp(0);
    (discount_amount, tax_amount, taxable + tax_amount)
}

impl SalesService {
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        products: ProductRepository,
        customers: CustomerRepository,
        tables: DiningTableRepository,
        discounts: DiscountRepository,
        invoices: InvoiceRepository,
        settings: SettingsRepository,
        audit: AuditService,
    ) -> Self {
        Self {
            products,
            customers,
            tables,
            discounts,
            invoices,
            settings,
            audit,
        }
    }

    // ---- Tables --------------------------------------------------------------------------

    pub async fn tables(&self) -> AppResult<Vec<DiningTable>> {
        self.tables.list().await
    }

    fn clean_table(input: DiningTableInput) -> AppResult<DiningTableInput> {
        if !TABLE_STATUSES.contains(&input.status.as_str()) {
            return Err(AppError::bad_request("Trạng thái bàn không hợp lệ"));
        }
        Ok(DiningTableInput {
            name: required(&input.name, "Tên bàn")?,
            status: input.status,
        })
    }

    pub async fn create_table(
        &self,
        input: DiningTableInput,
        actor: &Employee,
    ) -> AppResult<DiningTable> {
        let input = Self::clean_table(input)?;
        let id = self.tables.create(&input).await?;
        let created = self.tables.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Insert,
                "tables",
                Some(id),
                NONE,
                Some(&created),
            )
            .await;
        Ok(created)
    }

    pub async fn update_table(
        &self,
        id: i32,
        input: DiningTableInput,
        actor: &Employee,
    ) -> AppResult<DiningTable> {
        let input = Self::clean_table(input)?;
        let before = self.tables.find(id).await?;
        self.tables.update(id, &input).await?;
        let after = self.tables.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Update,
                "tables",
                Some(id),
                Some(&before),
                Some(&after),
            )
            .await;
        Ok(after)
    }

    pub async fn delete_table(&self, id: i32, actor: &Employee) -> AppResult<()> {
        let before = self.tables.find(id).await?;
        self.tables.delete(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Delete,
                "tables",
                Some(id),
                Some(&before),
                NONE,
            )
            .await;
        Ok(())
    }

    // ---- Discounts -----------------------------------------------------------------------

    pub async fn discounts(&self) -> AppResult<Vec<Discount>> {
        self.discounts.list().await
    }

    fn clean_discount(input: DiscountInput) -> AppResult<DiscountInput> {
        if !DISCOUNT_TYPES.contains(&input.discount_type.as_str()) {
            return Err(AppError::bad_request(
                "Loại khuyến mãi phải là phần trăm hoặc số tiền",
            ));
        }
        if input.value <= Decimal::ZERO {
            return Err(AppError::bad_request("Giá trị khuyến mãi phải lớn hơn 0"));
        }
        if input.discount_type == "percent" && input.value > Decimal::ONE_HUNDRED {
            return Err(AppError::bad_request("Khuyến mãi phần trăm tối đa 100%"));
        }
        if let (Some(s), Some(e)) = (input.start_date, input.end_date) {
            if e < s {
                return Err(AppError::bad_request("Ngày kết thúc phải sau ngày bắt đầu"));
            }
        }
        Ok(DiscountInput {
            code: required(&input.code, "Mã khuyến mãi")?.to_uppercase(),
            description: optional(&input.description),
            ..input
        })
    }

    pub async fn create_discount(
        &self,
        input: DiscountInput,
        actor: &Employee,
    ) -> AppResult<Discount> {
        let input = Self::clean_discount(input)?;
        if self.discounts.find_by_code(&input.code).await?.is_some() {
            return Err(AppError::Conflict("Mã khuyến mãi đã tồn tại".into()));
        }
        let id = self.discounts.create(&input).await?;
        let created = self.discounts.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Insert,
                "discounts",
                Some(id),
                NONE,
                Some(&created),
            )
            .await;
        Ok(created)
    }

    pub async fn update_discount(
        &self,
        id: i32,
        input: DiscountInput,
        actor: &Employee,
    ) -> AppResult<Discount> {
        let input = Self::clean_discount(input)?;
        let before = self.discounts.find(id).await?;
        if let Some(other) = self.discounts.find_by_code(&input.code).await? {
            if other.id != id {
                return Err(AppError::Conflict("Mã khuyến mãi đã tồn tại".into()));
            }
        }
        self.discounts.update(id, &input).await?;
        let after = self.discounts.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Update,
                "discounts",
                Some(id),
                Some(&before),
                Some(&after),
            )
            .await;
        Ok(after)
    }

    pub async fn delete_discount(&self, id: i32, actor: &Employee) -> AppResult<()> {
        let before = self.discounts.find(id).await?;
        self.discounts.delete(id).await.map_err(|e| {
            if e.is_foreign_key() {
                AppError::Conflict("Mã đã được dùng trong hóa đơn. Hãy tắt mã thay vì xóa.".into())
            } else {
                e
            }
        })?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Delete,
                "discounts",
                Some(id),
                Some(&before),
                NONE,
            )
            .await;
        Ok(())
    }

    /// A code that can be applied right now, or a 422 explaining why not.
    pub async fn usable_discount(&self, code: &str) -> AppResult<Discount> {
        let discount = self
            .discounts
            .find_by_code(code.trim())
            .await?
            .ok_or_else(|| AppError::bad_request("Mã khuyến mãi không tồn tại"))?;
        if !discount.is_usable_at(chrono::Local::now().naive_local()) {
            return Err(AppError::bad_request(
                "Mã khuyến mãi đã hết hạn hoặc đang tắt",
            ));
        }
        Ok(discount)
    }

    // ---- Cart and checkout ---------------------------------------------------------------

    async fn price_lines(&self, lines: &[CheckoutLine]) -> AppResult<Vec<PricedLine>> {
        if lines.is_empty() {
            return Err(AppError::bad_request("Đơn hàng chưa có sản phẩm"));
        }
        // The same product added twice becomes one line.
        let mut merged: Vec<(i32, i32, Option<Decimal>)> = Vec::new();
        for l in lines {
            if l.quantity <= 0 {
                return Err(AppError::bad_request("Số lượng phải lớn hơn 0"));
            }
            if l.unit_price.is_some_and(|p| p < Decimal::ZERO) {
                return Err(AppError::bad_request("Giá bán không được âm"));
            }
            match merged.iter_mut().find(|(id, _, _)| *id == l.product_id) {
                Some(m) => {
                    m.1 += l.quantity;
                    m.2 = l.unit_price.or(m.2);
                }
                None => merged.push((l.product_id, l.quantity, l.unit_price)),
            }
        }
        let ids: Vec<i32> = merged.iter().map(|m| m.0).collect();
        let mut products: HashMap<i32, Product> = self
            .products
            .find_many(&ids)
            .await?
            .into_iter()
            .map(|p| (p.id, p))
            .collect();
        merged
            .into_iter()
            .map(|(id, quantity, price)| {
                let product = products.remove(&id).ok_or_else(|| {
                    AppError::bad_request(format!("Sản phẩm #{id} không còn tồn tại"))
                })?;
                if product.quantity < quantity {
                    return Err(AppError::bad_request(format!(
                        "Không đủ hàng: {} chỉ còn {}",
                        product.name, product.quantity
                    )));
                }
                Ok(PricedLine {
                    unit_price: price.unwrap_or(product.price),
                    product,
                    quantity,
                })
            })
            .collect()
    }

    async fn quote_lines(&self, lines: &[PricedLine], code: Option<&str>) -> AppResult<CartQuote> {
        let subtotal: Decimal = lines
            .iter()
            .map(|l| l.unit_price * Decimal::from(l.quantity))
            .sum();
        let discount = match code.map(str::trim).filter(|c| !c.is_empty()) {
            Some(c) => Some(self.usable_discount(c).await?),
            None => None,
        };
        let tax_rate = self.settings.get().await?.tax_rate;
        let (discount_amount, tax_amount, total) =
            compute_totals(subtotal, discount.as_ref(), tax_rate);
        Ok(CartQuote {
            subtotal,
            discount_amount,
            tax_rate,
            tax_amount,
            total,
            discount,
        })
    }

    pub async fn quote(&self, req: &QuoteRequest) -> AppResult<CartQuote> {
        let lines = self.price_lines(&req.items).await?;
        self.quote_lines(&lines, req.discount_code.as_deref()).await
    }

    pub async fn checkout(
        &self,
        req: CheckoutRequest,
        cashier: &Employee,
    ) -> AppResult<CheckoutResponse> {
        if !PAYMENT_METHODS.contains(&req.payment_method.as_str()) {
            return Err(AppError::bad_request("Hình thức thanh toán không hợp lệ"));
        }
        if let Some(c) = req.customer_id {
            self.customers.find(c).await?;
        }
        if let Some(t) = req.table_id {
            self.tables.find(t).await?;
        }
        let lines = self.price_lines(&req.items).await?;
        let quote = self
            .quote_lines(&lines, req.discount_code.as_deref())
            .await?;
        if req.amount_received < quote.total {
            return Err(AppError::bad_request(format!(
                "Khách thanh toán chưa đủ: còn thiếu {}",
                format_vnd(quote.total - req.amount_received)
            )));
        }
        let change = req.amount_received - quote.total;
        let mut note = optional(&req.note).unwrap_or_default();
        if req.payment_method == "cash" {
            let cash = format!(
                "Khách đưa {}, thối lại {}",
                format_vnd(req.amount_received),
                format_vnd(change)
            );
            note = if note.is_empty() {
                cash
            } else {
                format!("{note}. {cash}")
            };
        }

        let sale = NewSale {
            customer_id: req.customer_id,
            employee_id: cashier.id,
            table_id: req.table_id,
            discount_id: quote.discount.as_ref().map(|d| d.id),
            total: quote.total,
            lines: lines
                .iter()
                .map(|l| NewSaleLine {
                    product_id: l.product.id,
                    name: l.product.name.clone(),
                    quantity: l.quantity,
                    unit_price: l.unit_price,
                })
                .collect(),
            payment_method: req.payment_method.clone(),
            payment_note: (!note.is_empty()).then_some(note),
        };
        let id = self.invoices.create_sale(&sale).await?;
        if let Some(t) = req.table_id {
            // The table is free again once its bill is paid.
            self.tables.set_status(t, "available").await?;
        }
        let invoice = self.invoice(id).await?;
        self.audit
            .record(
                Some(cashier),
                AuditAction::Insert,
                "invoices",
                Some(id),
                NONE,
                Some(&invoice),
            )
            .await;
        Ok(CheckoutResponse { invoice, change })
    }

    // ---- Invoices ------------------------------------------------------------------------

    pub async fn invoices(&self, query: &InvoiceQuery) -> AppResult<ListResponse<Invoice>> {
        self.invoices.list(query).await
    }

    pub async fn invoice(&self, id: i32) -> AppResult<InvoiceDetail> {
        let invoice = self.invoices.find(id).await?;
        let items = self.invoices.items(id).await?;
        let payments = self.invoices.payments(id).await?;
        let settings = self.settings.get().await?;
        let subtotal: Decimal = items
            .iter()
            .map(|i| i.unit_price * Decimal::from(i.quantity))
            .sum();
        let discount_amount = match invoice.discount_id {
            Some(d) => self
                .discounts
                .find(d)
                .await
                .map(|d| d.amount_for(subtotal))
                .unwrap_or(Decimal::ZERO),
            None => Decimal::ZERO,
        };
        // Only the total is stored; tax is what remains once the discount is taken off.
        let tax_amount = (invoice.total - (subtotal - discount_amount)).max(Decimal::ZERO);
        Ok(InvoiceDetail {
            code: settings.invoice_code(id),
            subtotal,
            discount_amount,
            tax_amount,
            items,
            payments,
            invoice,
        })
    }

    /// Cancels an invoice ("trả hàng"); with `restock` the goods return to stock.
    pub async fn refund(&self, id: i32, restock: bool, actor: &Employee) -> AppResult<()> {
        let before = self.invoice(id).await?;
        let note = format!("Trả hàng hóa đơn {}", before.code);
        self.invoices.delete(id, restock, &note).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Delete,
                "invoices",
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

    fn d(v: i64) -> Decimal {
        Decimal::from(v)
    }

    #[test]
    fn formats_vnd() {
        assert_eq!(format_vnd(d(100000)), "100.000 ₫");
        assert_eq!(format_vnd(d(5950)), "5.950 ₫");
        assert_eq!(format_vnd(d(0)), "0 ₫");
        assert_eq!(format_vnd(d(-1234567)), "-1.234.567 ₫");
    }

    #[test]
    fn totals_without_discount() {
        assert_eq!(
            compute_totals(d(55000), None, d(10)),
            (d(0), d(5500), d(60500))
        );
        assert_eq!(compute_totals(d(55000), None, d(0)), (d(0), d(0), d(55000)));
    }

    #[test]
    fn totals_with_percent_discount() {
        let sale10 = Discount {
            id: 1,
            code: "SALE10".into(),
            description: None,
            discount_type: "percent".into(),
            value: d(10),
            start_date: None,
            end_date: None,
            active: true,
        };
        // 55 000 - 5 500 = 49 500, VAT 10% = 4 950, total 54 450
        assert_eq!(
            compute_totals(d(55000), Some(&sale10), d(10)),
            (d(5500), d(4950), d(54450))
        );
    }
}
