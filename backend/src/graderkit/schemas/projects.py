from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_serializer, model_validator

from graderkit.schemas.common import iso_utc, iso_utc_optional


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    description: str = Field(default=None, max_length=500)


class ProjectUpdate(BaseModel):
    name: str = Field(default=None, min_length=1, max_length=80)
    description: str | None = Field(default=None, max_length=500)
    system_prompt: str | None = Field(default=None, max_length=20000)
    judge_key_id: int | None = None
    judge_model: str | None = Field(default=None, max_length=200)
    default_evaluator_id: int | None = None

    @model_validator(mode="after")
    def _require_a_field(self) -> ProjectUpdate:
        if not self.model_fields_set:
            raise ValueError("At least one field is required.")
        return self


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None = None
    system_prompt: str | None = None
    judge_key_id: int | None = None
    judge_model: str | None = None
    default_evaluator_id: int | None = None
    created_at: datetime
    updated_at: datetime

    @field_serializer("created_at", "updated_at", when_used="json")
    def _serialize_datetime(self, value: datetime) -> str:
        return iso_utc(value)


class ProjectSummary(ProjectOut):
    dataset_count: int
    case_count: int
    run_count: int
    last_run_at: datetime | None = None

    @field_serializer("last_run_at", when_used="json")
    def _serialize_last_run(self, value: datetime | None) -> str | None:
        return iso_utc_optional(value)


class ProjectList(BaseModel):
    items: list[ProjectSummary]
