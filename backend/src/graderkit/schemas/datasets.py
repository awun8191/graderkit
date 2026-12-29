from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer

from graderkit.schemas.common import iso_utc


class DatasetCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class DatasetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    name: str
    source_filename: str | None = None
    case_count: int
    created_at: datetime

    @field_serializer("created_at", when_used="json")
    def _serialize_datetime(self, value: datetime) -> str:
        return iso_utc(value)


class DatasetList(BaseModel):
    items: list[DatasetOut]


class CsvPreview(BaseModel):
    delimiter: str = Field(max_length=1)
    encoding: Literal["utf-8", "utf-8-sig"]
    columns: list[str]
    row_count: int = Field(ge=0)
    sample_rows: list[dict[str, str]] = Field(default_factory=list, max_length=5)


class ImportRowError(BaseModel):
    row: int
    message: str


class ImportResult(BaseModel):
    dataset_id: int
    imported: int = Field(ge=0)
    skipped: int = Field(ge=0)
    errors: list[ImportRowError] = Field(default_factory=list)
    case_count: int = 0
