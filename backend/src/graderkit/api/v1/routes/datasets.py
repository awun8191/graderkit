from typing import Annotated

from fastapi import APIRouter, File, Form, Path, Response, UploadFile

from graderkit.api.deps import SessionDep
from graderkit.errors import FileTooLarge
from graderkit.schemas.datasets import (
    CsvPreview,
    DatasetCreate,
    DatasetList,
    DatasetOut,
    ImportResult,
    ImportRowError,
)
from graderkit.services import csv_service, dataset_service

router = APIRouter(tags=["datasets"])

ProjectId = Annotated[int, Path(ge=1)]
DatasetId = Annotated[int, Path(ge=1)]


async def _read_upload(file: UploadFile) -> bytes:
    chunks: list[bytes] = []
    total = 0
    while chunk := await file.read(1024 * 1024):
        total += len(chunk)
        if total > csv_service.MAX_UPLOAD_BYTES:
            raise FileTooLarge("The file is more than 10 MB. Split the file and import each part.")
        chunks.append(chunk)
    return b"".join(chunks)


def _dataset_out(row, case_count: int) -> DatasetOut:
    return DatasetOut(
        id=row.id,
        project_id=row.project_id,
        name=row.name,
        source_filename=row.source_filename,
        case_count=case_count,
        created_at=row.created_at,
    )


@router.get("/projects/{project_id}/datasets")
async def list_datasets(project_id: ProjectId, session: SessionDep) -> DatasetList:
    rows = dataset_service.list_datasets(session, project_id)
    return DatasetList(items=[_dataset_out(row, count) for row, count in rows])


@router.post("/projects/{project_id}/datasets", status_code=201)
async def create_dataset(
    project_id: ProjectId,
    body: DatasetCreate,
    session: SessionDep,
) -> DatasetOut:
    row, case_count = dataset_service.create_dataset(session, project_id, name=body.name)
    return _dataset_out(row, case_count)


@router.get("/datasets/{dataset_id}")
async def get_dataset(dataset_id: DatasetId, session: SessionDep) -> DatasetOut:
    row, case_count = dataset_service.get_dataset(session, dataset_id)
    return _dataset_out(row, case_count)


@router.delete("/datasets/{dataset_id}", status_code=204)
async def delete_dataset(dataset_id: DatasetId, session: SessionDep) -> Response:
    dataset_service.delete_dataset(session, dataset_id)
    return Response(status_code=204)


@router.post("/csv/preview")
async def preview_csv(file: Annotated[UploadFile, File()]) -> CsvPreview:
    data = await _read_upload(file)
    preview = csv_service.preview_csv(data)
    return CsvPreview(
        delimiter=preview.delimiter,
        encoding=preview.encoding,
        columns=preview.columns,
        row_count=preview.row_count,
        sample_rows=preview.sample_rows,
    )


@router.post("/datasets/{dataset_id}/import")
async def import_csv(
    dataset_id: DatasetId,
    session: SessionDep,
    file: Annotated[UploadFile, File()],
    question_column: Annotated[str, Form()],
    response_column: Annotated[str, Form()],
    system_prompt_column: Annotated[str | None, Form()] = None,
    expected_output_column: Annotated[str | None, Form()] = None,
    external_id_column: Annotated[str | None, Form()] = None,
    has_header: Annotated[bool, Form()] = True,
) -> ImportResult:
    data = await _read_upload(file)
    outcome = csv_service.import_csv(
        session,
        dataset_id,
        data,
        filename=file.filename,
        question_column=question_column,
        response_column=response_column,
        system_prompt_column=system_prompt_column,
        expected_output_column=expected_output_column,
        external_id_column=external_id_column,
        has_header=has_header,
    )
    return ImportResult(
        dataset_id=outcome.dataset_id,
        imported=outcome.imported,
        skipped=outcome.skipped,
        errors=[ImportRowError.model_validate(error) for error in outcome.errors],
        case_count=outcome.case_count,
    )


@router.get("/datasets/{dataset_id}/export")
async def export_dataset(dataset_id: DatasetId, session: SessionDep) -> Response:
    content = csv_service.export_csv(session, dataset_id)
    filename = f"dataset-{dataset_id}-cases.csv"
    return Response(
        content=content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
