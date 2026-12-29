from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, field_serializer, model_validator

from graderkit.schemas.common import iso_utc

QUESTION_MAX_LENGTH = 20000
AI_RESPONSE_MAX_LENGTH = 50000
SYSTEM_PROMPT_MAX_LENGTH = 20000
EXPECTED_OUTPUT_MAX_LENGTH = 20000
EXTERNAL_ID_MAX_LENGTH = 200


class CaseUpdate(BaseModel):
    question: str = Field(default=None, min_length=1, max_length=QUESTION_MAX_LENGTH)
    ai_response: str = Field(default=None, min_length=1, max_length=AI_RESPONSE_MAX_LENGTH)
    system_prompt: str | None = Field(default=None, max_length=SYSTEM_PROMPT_MAX_LENGTH)
    expected_output: str | None = Field(default=None, max_length=EXPECTED_OUTPUT_MAX_LENGTH)
    metadata: dict[str, Any] = Field(default=None)

    @model_validator(mode="after")
    def _require_a_field(self) -> CaseUpdate:
        if not self.model_fields_set:
            raise ValueError("At least one field is required.")
        return self


class CaseOut(BaseModel):
    id: int
    dataset_id: int
    external_id: str | None = None
    row_index: int
    question: str
    ai_response: str
    system_prompt: str | None = None
    expected_output: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime

    @field_serializer("created_at", when_used="json")
    def _serialize_datetime(self, value: datetime) -> str:
        return iso_utc(value)


class CasePage(BaseModel):
    items: list[CaseOut]
    total: int
    page: int
    limit: int
    pages: int
