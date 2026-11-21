//! Excel import/export via `calamine` (read) and `rust_xlsxwriter` (write)
//! (ADR-004: npm xlsx is vulnerable/stale — never used, ERR-003).

use std::path::Path;

use calamine::{open_workbook, Reader, Xlsx};
use rust_xlsxwriter::Workbook;

use crate::error::AppError;

/// A minimal parsed sheet: header row + stringified rows (entity.md §5 SpreadsheetEntity).
#[derive(serde::Serialize)]
pub struct SheetData {
    pub sheet_name: String,
    pub headers: Vec<String>,
    pub rows: Vec<Vec<String>>,
}

/// Read the first used range of a workbook's sheet into string cells.
pub fn read_first_sheet(path: &Path) -> Result<SheetData, AppError> {
    let mut workbook: Xlsx<_> = open_workbook(path).map_err(
        |e: <Xlsx<std::io::BufReader<std::fs::File>> as Reader<
            std::io::BufReader<std::fs::File>,
        >>::Error| AppError::FileLoadError {
            message: "cannot open xlsx".to_string(),
            cause: Some(e.to_string()),
        },
    )?;
    let sheet_name =
        workbook
            .sheet_names()
            .first()
            .cloned()
            .ok_or_else(|| AppError::FileLoadError {
                message: "workbook has no sheets".to_string(),
                cause: None,
            })?;
    let range = workbook
        .worksheet_range(&sheet_name)
        .map_err(|e| AppError::FileLoadError {
            message: format!("cannot read sheet {sheet_name}"),
            cause: Some(e.to_string()),
        })?;

    let mut rows_iter = range.rows();
    let headers: Vec<String> = rows_iter
        .next()
        .map(|row| row.iter().map(cell_to_string).collect())
        .unwrap_or_default();
    let rows: Vec<Vec<String>> = rows_iter
        .map(|row| row.iter().map(cell_to_string).collect())
        .collect();
    Ok(SheetData {
        sheet_name,
        headers,
        rows,
    })
}

fn cell_to_string(cell: &calamine::Data) -> String {
    match cell {
        calamine::Data::Empty => String::new(),
        calamine::Data::String(s) => s.clone(),
        calamine::Data::Float(f) => {
            if f.fract() == 0.0 {
                format!("{}", *f as i64)
            } else {
                format!("{f}")
            }
        }
        calamine::Data::Bool(b) => b.to_string(),
        other => format!("{other}"),
    }
}

/// Write headers + rows to an xlsx file (entity.md §5 TableEntity export).
pub fn write_sheet(
    path: &std::path::Path,
    headers: &[String],
    rows: &[Vec<String>],
) -> Result<(), AppError> {
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet
        .write_row(0, 0, headers)
        .map_err(|e| AppError::FileSaveError {
            message: "write header row".to_string(),
            cause: Some(e.to_string()),
        })?;
    for (row_index, row) in rows.iter().enumerate() {
        sheet
            .write_row((row_index + 1) as u32, 0, row)
            .map_err(|e| AppError::FileSaveError {
                message: format!("write row {}", row_index + 1),
                cause: Some(e.to_string()),
            })?;
    }
    workbook.save(path).map_err(|e| AppError::FileSaveError {
        message: format!("save {}", path.display()),
        cause: Some(e.to_string()),
    })?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn write_then_read_round_trip() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("out.xlsx");
        write_sheet(
            &path,
            &["Item".to_string(), "Qty".to_string()],
            &[
                vec!["A".to_string(), "1".to_string()],
                vec!["B".to_string(), "2".to_string()],
            ],
        )
        .unwrap();
        let sheet = read_first_sheet(&path).unwrap();
        assert_eq!(sheet.headers, vec!["Item", "Qty"]);
        assert_eq!(sheet.rows.len(), 2);
        assert_eq!(sheet.rows[0][0], "A");
        assert_eq!(sheet.rows[1][1], "2");
    }

    #[test]
    fn missing_file_is_clean_error() {
        let dir = tempfile::tempdir().unwrap();
        let result = read_first_sheet(&dir.path().join("missing.xlsx"));
        assert!(matches!(result, Err(AppError::FileLoadError { .. })));
    }
}
