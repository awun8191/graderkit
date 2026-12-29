from typing import Annotated

from fastapi import APIRouter, Path, Response

from graderkit.api.deps import SessionDep
from graderkit.schemas.projects import (
    ProjectCreate,
    ProjectList,
    ProjectOut,
    ProjectSummary,
    ProjectUpdate,
)
from graderkit.services import project_service

router = APIRouter(prefix="/projects", tags=["projects"])

ProjectId = Annotated[int, Path(ge=1)]


@router.get("")
async def list_projects(session: SessionDep) -> ProjectList:
    rows = project_service.list_projects(session)
    return ProjectList(items=[ProjectSummary.model_validate(row) for row in rows])


@router.post("", status_code=201)
async def create_project(body: ProjectCreate, session: SessionDep) -> ProjectOut:
    row = project_service.create_project(
        session,
        name=body.name,
        description=body.description,
    )
    return ProjectOut.model_validate(row)


@router.get("/{project_id}")
async def get_project(project_id: ProjectId, session: SessionDep) -> ProjectOut:
    row = project_service.get_project(session, project_id)
    return ProjectOut.model_validate(row)


@router.patch("/{project_id}")
async def update_project(
    project_id: ProjectId,
    body: ProjectUpdate,
    session: SessionDep,
) -> ProjectOut:
    row = project_service.update_project(
        session,
        project_id,
        body.model_dump(exclude_unset=True),
    )
    return ProjectOut.model_validate(row)


@router.delete("/{project_id}", status_code=204)
async def delete_project(project_id: ProjectId, session: SessionDep) -> Response:
    project_service.delete_project(session, project_id)
    return Response(status_code=204)
