use super::repository;
use crate::error::AppResult;
use crate::models::Settings;

repository!(
    /// `settings`: a single row with id 1.
    SettingsRepository
);

const SETTINGS_SELECT: &str = "SELECT COALESCE(store_name, 'POS App') AS store_name, address, \
    phone, email, logo_path, COALESCE(tax_rate, 0) AS tax_rate, \
    COALESCE(currency, 'VND') AS currency, COALESCE(invoice_prefix, 'INV-') AS invoice_prefix, \
    printer_name, COALESCE(default_language, 'VI') AS default_language, backup_path, updated_at \
    FROM settings WHERE id = 1";

impl SettingsRepository {
    /// Reads the settings row, creating it with defaults on a fresh database.
    pub async fn get(&self) -> AppResult<Settings> {
        if let Some(s) = sqlx::query_as(SETTINGS_SELECT)
            .fetch_optional(&self.pool)
            .await?
        {
            return Ok(s);
        }
        sqlx::query(
            "INSERT IGNORE INTO settings (id, store_name, tax_rate, currency, invoice_prefix, \
             default_language) VALUES (1, 'POS App', 0, 'VND', 'INV-', 'VI')",
        )
        .execute(&self.pool)
        .await?;
        Ok(sqlx::query_as(SETTINGS_SELECT)
            .fetch_one(&self.pool)
            .await?)
    }

    pub async fn update(&self, s: &Settings) -> AppResult<()> {
        self.get().await?;
        sqlx::query(
            "UPDATE settings SET store_name = ?, address = ?, phone = ?, email = ?, logo_path = ?, \
             tax_rate = ?, currency = ?, invoice_prefix = ?, printer_name = ?, \
             default_language = ?, backup_path = ? WHERE id = 1",
        )
        .bind(&s.store_name)
        .bind(&s.address)
        .bind(&s.phone)
        .bind(&s.email)
        .bind(&s.logo_path)
        .bind(s.tax_rate)
        .bind(&s.currency)
        .bind(&s.invoice_prefix)
        .bind(&s.printer_name)
        .bind(&s.default_language)
        .bind(&s.backup_path)
        .execute(&self.pool)
        .await?;
        Ok(())
    }
}
