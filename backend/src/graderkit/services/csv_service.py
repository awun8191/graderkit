import codecs
import csv
import io
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from graderkit.errors import NotFound, ValidationFailed
from graderkit.models import Dataset, TestCase
from graderkit.schemas.cases import (
    AI_RESPONSE_MAX_LENGTH,
    EXPECTED_OUTPUT_MAX_LENGTH,
    EXTERNAL_ID_MAX_LENGTH,
    QUESTION_MAX_LENGTH,
    SYSTEM_PROMPT_MAX_LENGTH,
)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
SAMPLE_ROWS = 5
EXPORT_COLUMNS = (
    "external_id",
    "question",
    "ai_response",
    "system_prompt",
    "expected_output",
    "created_at",
)
FORMULA_PREFIXES = ("=", "+", "-", "@")
FIELD_MAX_LENGTHS = (
    ("question", QUESTION_MAX_LENGTH),
    ("ai_response", AI_RESPONSE_MAX_LENGTH),
    ("system_prompt", SYSTEM_PROMPT_MAX_LENGTH),
    ("expected_output", EXPECTED_OUTPUT_MAX_LENGTH),
    ("external_id", EXTERNAL_ID_MAX_LENGTH),
)


@dataclass(frozen=True, slots=True)
class CsvPreviewData:
    delimiter: str
    encoding: str
    columns: list[str]
    row_count: int
    sample_rows: list[dict[str, str]]


@dataclass(frozen=True, slots=True)
class ImportOutcome:
    dataset_id: int
    imported: int
    skipped: int
    errors: list[dict[str, str | int]]
    case_count: int


def _invalid(field: str, message: str) -> ValidationFailed:
    return ValidationFailed(
        "The request has an invalid field.",
        [{"field": field, "message": message}],
    )


def _decode(data: bytes) -> tuple[str, str]:
    if not data:
        raise _invalid("file", "The file is empty.")
    encoding = "utf-8-sig" if data.startswith(codecs.BOM_UTF8) else "utf-8"
    try:
        text = data.decode(encoding)
    except UnicodeDecodeError as exc:
        raise _invalid("file", "The file must be UTF-8 encoded.") from exc
    if not text.strip():
        raise _invalid("file", "The file is empty.")
    return text, encoding


def _detect_delimiter(text: str) -> str:
    counts = {",": 0, ";": 0, "\t": 0}
    in_quotes = False
    started = False
    for char in text:
        if char == '"':
            in_quotes = not in_quotes
            started = True
        elif in_quotes:
            continue
        elif char in counts:
            counts[char] += 1
            started = True
        elif char in "\r\n" and started:
            break
        elif not char.isspace():
            started = True
    delimiter = max(counts, key=lambda key: counts[key])
    return delimiter if counts[delimiter] else ","


def _read_rows(text: str, delimiter: str) -> list[list[str]]:
    try:
        return list(csv.reader(io.StringIO(text, newline=""), delimiter=delimiter))
    except csv.Error as exc:
        raise _invalid("file", "The CSV file could not be read.") from exc


def preview_csv(data: bytes) -> CsvPreviewData:
    text, encoding = _decode(data)
    delimiter = _detect_delimiter(text)
    rows = _read_rows(text, delimiter)
    if not rows or not any(cell.strip() for cell in rows[0]):
        raise _invalid("file", "The file is empty. Choose a CSV file with a header row.")
    columns = list(rows[0])
    data_rows = [row for row in rows[1:] if any(cell.strip() for cell in row)]
    sample_rows = [
        {column: row[index] if index < len(row) else "" for index, column in enumerate(columns)}
        for row in data_rows[:SAMPLE_ROWS]
    ]
    return CsvPreviewData(
        delimiter=delimiter,
        encoding=encoding,
        columns=columns,
        row_count=len(data_rows),
        sample_rows=sample_rows,
    )


def _parse_import(data: bytes, has_header: bool) -> tuple[list[str], list[list[str]]]:
    text, _encoding = _decode(data)
    delimiter = _detect_delimiter(text)
    rows = _read_rows(text, delimiter)
    if not rows:
        raise _invalid("file", "The file is empty.")
    if has_header:
        if not any(cell.strip() for cell in rows[0]):
            raise _invalid("file", "The file has no header row.")
        return list(rows[0]), rows[1:]
    width = max((len(row) for row in rows), default=0)
    if width == 0:
        raise _invalid("file", "The file is empty.")
    return [f"column_{index}" for index in range(1, width + 1)], rows


def _validate_mapping(
    columns: list[str],
    *,
    question_column: str,
    response_column: str,
    system_prompt_column: str | None,
    expected_output_column: str | None,
    external_id_column: str | None,
) -> None:
    available = set(columns)
    errors: list[dict[str, str]] = []
    checks = [
        ("question_column", question_column, True),
        ("response_column", response_column, True),
        ("system_prompt_column", system_prompt_column, False),
        ("expected_output_column", expected_output_column, False),
        ("external_id_column", external_id_column, False),
    ]
    for field, value, required in checks:
        label = field.removesuffix("_column").replace("_", " ")
        if not value:
            if required:
                errors.append({"field": field, "message": f"Choose the {label} column."})
            continue
        if value not in available:
            errors.append({"field": field, "message": f"The {label} column does not exist."})
    if errors:
        raise ValidationFailed("The request has an invalid field.", errors)


def _cell(row: list[str], index: int | None) -> str:
    if index is None or index >= len(row):
        return ""
    return row[index]


def _optional_value(row: list[str], index: int | None) -> str | None:
    value = _cell(row, index).strip()
    return value or None


def import_csv(
    session: Session,
    dataset_id: int,
    data: bytes,
    *,
    filename: str | None,
    question_column: str,
    response_column: str,
    system_prompt_column: str | None = None,
    expected_output_column: str | None = None,
    external_id_column: str | None = None,
    has_header: bool = True,
) -> ImportOutcome:
    dataset = session.get(Dataset, dataset_id)
    if dataset is None:
        raise NotFound("The dataset does not exist.")
    columns, data_rows = _parse_import(data, has_header)
    _validate_mapping(
        columns,
        question_column=question_column,
        response_column=response_column,
        system_prompt_column=system_prompt_column,
        expected_output_column=expected_output_column,
        external_id_column=external_id_column,
    )

    indexes = {name: index for index, name in enumerate(columns)}
    mapped = {
        column
        for column in (
            question_column,
            response_column,
            system_prompt_column,
            expected_output_column,
            external_id_column,
        )
        if column
    }
    max_row = session.scalar(
        select(func.max(TestCase.row_index)).where(TestCase.dataset_id == dataset_id)
    )
    next_index = (max_row or 0) + 1
    now = datetime.now(UTC)
    errors: list[dict[str, str | int]] = []
    new_cases: list[TestCase] = []

    for number, row in enumerate(data_rows, start=1):
        if not row or not any(cell.strip() for cell in row):
            errors.append({"row": number, "message": "The row is empty."})
            continue
        question = _cell(row, indexes[question_column]).strip()
        if not question:
            errors.append({"row": number, "message": "The question is empty."})
            continue
        response = _cell(row, indexes[response_column]).strip()
        if not response:
            errors.append({"row": number, "message": "The response is empty."})
            continue
        values = {
            "question": question,
            "ai_response": response,
            "system_prompt": _optional_value(
                row, indexes[system_prompt_column] if system_prompt_column else None
            ),
            "expected_output": _optional_value(
                row, indexes[expected_output_column] if expected_output_column else None
            ),
            "external_id": _optional_value(
                row, indexes[external_id_column] if external_id_column else None
            ),
        }
        too_long = [
            f"The {field} exceeds the {limit} character limit."
            for field, limit in FIELD_MAX_LENGTHS
            if values[field] is not None and len(values[field]) > limit
        ]
        if too_long:
            errors.append({"row": number, "message": " ".join(too_long)})
            continue
        extra_metadata = {
            column: row[index]
            for index, column in enumerate(columns)
            if column not in mapped and index < len(row) and row[index].strip()
        }
        new_cases.append(
            TestCase(
                dataset_id=dataset_id,
                external_id=values["external_id"],
                row_index=next_index,
                question=question,
                ai_response=response,
                system_prompt=values["system_prompt"],
                expected_output=values["expected_output"],
                metadata_=extra_metadata,
                created_at=now,
                updated_at=now,
            )
        )
        next_index += 1

    if new_cases:
        session.add_all(new_cases)
    if filename:
        dataset.source_filename = filename
    session.commit()
    case_count = (
        session.scalar(
            select(func.count()).select_from(TestCase).where(TestCase.dataset_id == dataset_id)
        )
        or 0
    )
    return ImportOutcome(
        dataset_id=dataset_id,
        imported=len(new_cases),
        skipped=len(errors),
        errors=errors,
        case_count=case_count,
    )


def _iso_utc(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def _export_cell(value: str | None) -> str:
    text = "" if value is None else str(value)
    if text.startswith(FORMULA_PREFIXES):
        return "'" + text
    return text


def export_csv(session: Session, dataset_id: int) -> bytes:
    if session.get(Dataset, dataset_id) is None:
        raise NotFound("The dataset does not exist.")
    cases = session.scalars(
        select(TestCase)
        .where(TestCase.dataset_id == dataset_id)
        .order_by(TestCase.row_index, TestCase.id)
    )
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(EXPORT_COLUMNS)
    for case in cases:
        writer.writerow(
            [
                _export_cell(case.external_id),
                _export_cell(case.question),
                _export_cell(case.ai_response),
                _export_cell(case.system_prompt),
                _export_cell(case.expected_output),
                _export_cell(_iso_utc(case.created_at)),
            ]
        )
    return buffer.getvalue().encode("utf-8")
