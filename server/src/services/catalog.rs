use super::{AuditService, NONE};
use crate::error::{AppError, AppResult};
use crate::models::{
    optional, required, AuditAction, Category, CategoryInput, Employee, ListResponse, Product,
    ProductInput, ProductQuery, StockInput, StockMovement, StockQuery,
};
use crate::repositories::{CategoryRepository, ProductRepository, StockRepository};
use rust_decimal::Decimal;
use std::path::PathBuf;

/// Categories, products, product images and stock movements.
pub struct CatalogService {
    categories: CategoryRepository,
    products: ProductRepository,
    stock: StockRepository,
    audit: AuditService,
    uploads_dir: PathBuf,
}

pub const IMAGE_EXTENSIONS: [&str; 4] = ["png", "jpg", "jpeg", "webp"];
pub const MAX_IMAGE_BYTES: usize = 5 * 1024 * 1024;

impl CatalogService {
    pub fn new(
        categories: CategoryRepository,
        products: ProductRepository,
        stock: StockRepository,
        audit: AuditService,
        uploads_dir: PathBuf,
    ) -> Self {
        Self {
            categories,
            products,
            stock,
            audit,
            uploads_dir,
        }
    }

    // ---- Categories ----------------------------------------------------------------------

    pub async fn categories(&self) -> AppResult<Vec<Category>> {
        self.categories.list().await
    }

    pub async fn category(&self, id: i32) -> AppResult<Category> {
        self.categories.find(id).await
    }

    fn clean_category(input: CategoryInput) -> AppResult<CategoryInput> {
        Ok(CategoryInput {
            name: required(&input.name, "Tên danh mục")?,
            description: optional(&input.description),
        })
    }

    pub async fn create_category(
        &self,
        input: CategoryInput,
        actor: &Employee,
    ) -> AppResult<Category> {
        let input = Self::clean_category(input)?;
        let id = self.categories.create(&input).await?;
        let created = self.categories.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Insert,
                "categories",
                Some(id),
                NONE,
                Some(&created),
            )
            .await;
        Ok(created)
    }

    pub async fn update_category(
        &self,
        id: i32,
        input: CategoryInput,
        actor: &Employee,
    ) -> AppResult<Category> {
        let input = Self::clean_category(input)?;
        let before = self.categories.find(id).await?;
        self.categories.update(id, &input).await?;
        let after = self.categories.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Update,
                "categories",
                Some(id),
                Some(&before),
                Some(&after),
            )
            .await;
        Ok(after)
    }

    pub async fn delete_category(&self, id: i32, actor: &Employee) -> AppResult<()> {
        let before = self.categories.find(id).await?;
        if before.product_count > 0 {
            return Err(AppError::Conflict(format!(
                "Danh mục đang có {} sản phẩm. Hãy chuyển sản phẩm sang danh mục khác trước.",
                before.product_count
            )));
        }
        self.categories.delete(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Delete,
                "categories",
                Some(id),
                Some(&before),
                NONE,
            )
            .await;
        Ok(())
    }

    // ---- Products ------------------------------------------------------------------------

    pub async fn products(&self, query: &ProductQuery) -> AppResult<ListResponse<Product>> {
        self.products.list(query).await
    }

    pub async fn product(&self, id: i32) -> AppResult<Product> {
        self.products.find(id).await
    }

    pub async fn product_by_barcode(&self, barcode: &str) -> AppResult<Product> {
        self.products.find_by_barcode(barcode.trim()).await
    }

    async fn clean_product(&self, input: ProductInput) -> AppResult<ProductInput> {
        if input.price < Decimal::ZERO {
            return Err(AppError::bad_request("Giá bán không được âm"));
        }
        if input.quantity < 0 {
            return Err(AppError::bad_request("Số lượng không được âm"));
        }
        if let Some(c) = input.category_id {
            self.categories.find(c).await?;
        }
        Ok(ProductInput {
            barcode: optional(&input.barcode),
            name: required(&input.name, "Tên sản phẩm")?,
            image_path: optional(&input.image_path),
            ..input
        })
    }

    pub async fn create_product(
        &self,
        input: ProductInput,
        actor: &Employee,
    ) -> AppResult<Product> {
        let input = self.clean_product(input).await?;
        let id = self.products.create(&input).await?;
        let created = self.products.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Insert,
                "products",
                Some(id),
                NONE,
                Some(&created),
            )
            .await;
        Ok(created)
    }

    pub async fn update_product(
        &self,
        id: i32,
        input: ProductInput,
        actor: &Employee,
    ) -> AppResult<Product> {
        let input = self.clean_product(input).await?;
        let before = self.products.find(id).await?;
        let version = input.version.unwrap_or(before.version);
        self.products.update(id, &input, version).await?;
        let after = self.products.find(id).await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Update,
                "products",
                Some(id),
                Some(&before),
                Some(&after),
            )
            .await;
        Ok(after)
    }

    pub async fn delete_product(&self, id: i32, actor: &Employee) -> AppResult<()> {
        let before = self.products.find(id).await?;
        self.products.delete(id).await.map_err(|e| match e {
            e if e.is_foreign_key() => AppError::Conflict(
                "Sản phẩm đã có trong hóa đơn hoặc phiếu kho nên không thể xóa. Hãy đặt số lượng về 0 thay vì xóa.".into(),
            ),
            other => other,
        })?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Delete,
                "products",
                Some(id),
                Some(&before),
                NONE,
            )
            .await;
        Ok(())
    }

    /// Saves an uploaded image under `uploads/products/` and returns the file name to store
    /// in `image_path`.
    pub async fn save_product_image(&self, original_name: &str, bytes: &[u8]) -> AppResult<String> {
        let ext = original_name
            .rsplit_once('.')
            .map(|(_, e)| e.to_ascii_lowercase())
            .filter(|e| IMAGE_EXTENSIONS.contains(&e.as_str()))
            .ok_or_else(|| AppError::bad_request("Ảnh phải là PNG, JPG hoặc WEBP"))?;
        if bytes.is_empty() || bytes.len() > MAX_IMAGE_BYTES {
            return Err(AppError::bad_request("Ảnh phải nhỏ hơn 5 MB"));
        }
        let mut id = [0u8; 8];
        rand::RngCore::fill_bytes(&mut rand::thread_rng(), &mut id);
        let name = format!(
            "{}.{ext}",
            id.iter().map(|b| format!("{b:02x}")).collect::<String>()
        );
        let dir = self.uploads_dir.join("products");
        tokio::fs::create_dir_all(&dir)
            .await
            .map_err(|e| AppError::Internal(e.to_string()))?;
        tokio::fs::write(dir.join(&name), bytes)
            .await
            .map_err(|e| AppError::Internal(e.to_string()))?;
        Ok(name)
    }

    // ---- Stock ---------------------------------------------------------------------------

    pub async fn stock_movements(
        &self,
        query: &StockQuery,
    ) -> AppResult<ListResponse<StockMovement>> {
        self.stock.list(query).await
    }

    /// `kind` is `in` (nhập kho) or `out` (xuất kho).
    pub async fn record_stock(
        &self,
        kind: &str,
        input: StockInput,
        actor: &Employee,
    ) -> AppResult<Product> {
        if input.quantity <= 0 {
            return Err(AppError::bad_request("Số lượng phải lớn hơn 0"));
        }
        let input = StockInput {
            note: optional(&input.note),
            ..input
        };
        let id = self.stock.record(kind, &input).await?;
        let table = if kind == "in" {
            "stock_in"
        } else {
            "stock_out"
        };
        self.audit
            .record(
                Some(actor),
                AuditAction::Insert,
                table,
                Some(id),
                NONE,
                Some(&input),
            )
            .await;
        self.products.find(input.product_id).await
    }
}
