use super::AuditService;
use crate::error::{AppError, AppResult};
use crate::models::{optional, required, AuditAction, Employee, Settings};
use crate::repositories::SettingsRepository;
use rust_decimal::Decimal;

pub struct SettingsService {
    repo: SettingsRepository,
    audit: AuditService,
}

impl SettingsService {
    pub fn new(repo: SettingsRepository, audit: AuditService) -> Self {
        Self { repo, audit }
    }

    pub async fn get(&self) -> AppResult<Settings> {
        self.repo.get().await
    }

    pub async fn update(&self, input: Settings, actor: &Employee) -> AppResult<Settings> {
        if input.tax_rate < Decimal::ZERO || input.tax_rate > Decimal::ONE_HUNDRED {
            return Err(AppError::bad_request("Thuế phải từ 0 đến 100%"));
        }
        let clean = Settings {
            store_name: required(&input.store_name, "Tên cửa hàng")?,
            address: optional(&input.address),
            phone: optional(&input.phone),
            email: optional(&input.email),
            logo_path: optional(&input.logo_path),
            currency: required(&input.currency, "Tiền tệ")?.to_uppercase(),
            invoice_prefix: input.invoice_prefix.trim().to_owned(),
            printer_name: optional(&input.printer_name),
            default_language: required(&input.default_language, "Ngôn ngữ")?.to_uppercase(),
            backup_path: optional(&input.backup_path),
            ..input
        };
        let before = self.repo.get().await?;
        self.repo.update(&clean).await?;
        let after = self.repo.get().await?;
        self.audit
            .record(
                Some(actor),
                AuditAction::Update,
                "settings",
                Some(1),
                Some(&before),
                Some(&after),
            )
            .await;
        Ok(after)
    }
}
