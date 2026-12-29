from typing import Annotated, Literal

from fastapi import APIRouter, Path, Query, Response

from graderkit.api.deps import SessionDep
from graderkit.schemas.cases import CaseOut, CasePage, CaseUpdate
from graderkit.services import case_service

router = APIRouter(tags=["cases"])

ProjectId = Annotated[int, Path(ge=1)]
CaseId = Annotated[int, Path(ge=1)]
SortField = Literal["row_index", "question", "created_at", "updated_at"]
OrderDir = Literal["asc", "desc"]


def _case_out(row) -> CaseOut:
    return CaseOut(
        id=row.id,
        dataset_id=row.dataset_id,
        external_id=row.external_id,
        row_index=row.row_index,
        question=row.question,
        ai_response=row.ai_response,
        system_prompt=row.system_prompt,
        expected_output=row.expected_output,
        metadata=row.metadata_ or {},
        created_at=row.created_at,
    )


@router.get("/projects/{project_id}/cases")
async def list_cases(
    project_id: ProjectId,
    session: SessionDep,
    dataset_id: Annotated[int | None, Query(ge=1)] = None,
    q: Annotated[str | None, Query(max_length=200)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    sort: Annotated[SortField, Query()] = "row_index",
    order: Annotated[OrderDir, Query()] = "asc",
) -> CasePage:
    result = case_service.list_cases(
        session,
        project_id,
        dataset_id=dataset_id,
        q=q,
        page=page,
        limit=limit,
        sort=sort,
        order=order,
    )
    return CasePage(
        items=[_case_out(row) for row in result.items],
        total=result.total,
        page=result.page,
        limit=result.limit,
        pages=result.pages,
    )


@router.get("/cases/{case_id}")
async def get_case(case_id: CaseId, session: SessionDep) -> CaseOut:
    return _case_out(case_service.get_case(session, case_id))


@router.patch("/cases/{case_id}")
async def update_case(case_id: CaseId, body: CaseUpdate, session: SessionDep) -> CaseOut:
    row = case_service.update_case(session, case_id, body.model_dump(exclude_unset=True))
    return _case_out(row)


@router.delete("/cases/{case_id}", status_code=204)
async def delete_case(case_id: CaseId, session: SessionDep) -> Response:
    case_service.delete_case(session, case_id)
    return Response(status_code=204)
