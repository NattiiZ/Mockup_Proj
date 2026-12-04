import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.auth import bearer, get_current_user
from app.core.config import AUTH_ENABLED
from app.database.connection import get_db
from app.models.packing_list import PackingList

router = APIRouter(prefix="/packing-lists", tags=["Packing"])

PACK_ROLES = {"admin", "packer"}


class Actor:
    def __init__(self, name=None, role="admin"):
        self.name = name
        self.role = role


def get_actor(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> Actor:
    if not AUTH_ENABLED:
        return Actor()
    user = get_current_user(credentials, db)
    return Actor(getattr(user, "full_name", None) or user.id, user.role)


def require_packer(actor: Actor = Depends(get_actor)) -> Actor:
    if actor.role not in PACK_ROLES:
        raise HTTPException(403, "เฉพาะฝ่ายแพ็คเท่านั้น")
    return actor


def to_dict(pl: PackingList):
    return {
        "id": pl.id,
        "no": pl.no,
        "po": pl.po,
        "so": pl.so,
        "customer": pl.customer,
        "status": pl.status,
        "lines": json.loads(pl.lines_json or "[]"),
        "boxes": json.loads(pl.boxes_json or "[]"),
        "created_by": pl.created_by,
        "created_at": pl.created_at.isoformat() if pl.created_at else None,
        "updated_at": pl.updated_at.isoformat() if pl.updated_at else None,
        "sent_at": pl.sent_at.isoformat() if pl.sent_at else None,
        "sent_by": pl.sent_by,
    }


def get_or_404(db, pl_id) -> PackingList:
    pl = db.query(PackingList).filter(PackingList.id == pl_id).first()
    if not pl:
        raise HTTPException(404, "ไม่พบ Packing List")
    return pl


class CreateBody(BaseModel):
    po: str
    so: str
    customer: str = ""
    lines: list[dict]


class UpdateBody(BaseModel):
    boxes: list[dict] | None = None
    status: str | None = None


@router.get("/")
def list_packing(actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    q = db.query(PackingList)
    # ฝ่ายขายเห็นเฉพาะใบที่ฝ่ายแพ็คส่งมาแล้ว
    if actor.role not in PACK_ROLES:
        q = q.filter(PackingList.sent_at.isnot(None))
    return [to_dict(pl) for pl in q.order_by(PackingList.id.desc()).all()]


@router.post("/")
def create_packing(body: CreateBody, actor: Actor = Depends(require_packer), db: Session = Depends(get_db)):
    if db.query(PackingList).filter(PackingList.po == body.po, PackingList.so == body.so).first():
        raise HTTPException(409, f"PO {body.po} / SO {body.so} มี Packing List แล้ว")
    last = db.query(PackingList).order_by(PackingList.id.desc()).first()
    seq = (int("".join(c for c in last.no if c.isdigit()) or 0) if last else 0) + 1
    pl = PackingList(
        no=f"PL-{seq:04d}",
        po=body.po,
        so=body.so,
        customer=body.customer,
        status="working",
        lines_json=json.dumps(body.lines, ensure_ascii=False, default=str),
        boxes_json="[]",
        created_by=actor.name,
    )
    db.add(pl)
    db.commit()
    db.refresh(pl)
    return to_dict(pl)


@router.put("/{pl_id}")
def update_packing(pl_id: int, body: UpdateBody, actor: Actor = Depends(require_packer), db: Session = Depends(get_db)):
    pl = get_or_404(db, pl_id)
    if pl.sent_at:
        raise HTTPException(409, "ส่งให้ฝ่ายขายแล้ว แก้ไขไม่ได้ — ยกเลิกการส่งก่อน")
    if body.boxes is not None:
        pl.boxes_json = json.dumps(body.boxes, ensure_ascii=False)
    if body.status is not None:
        if body.status not in ("working", "done"):
            raise HTTPException(400, "สถานะไม่ถูกต้อง")
        pl.status = body.status
    db.commit()
    db.refresh(pl)
    return to_dict(pl)


@router.post("/{pl_id}/send")
def send_packing(pl_id: int, actor: Actor = Depends(require_packer), db: Session = Depends(get_db)):
    pl = get_or_404(db, pl_id)
    if pl.status != "done":
        raise HTTPException(400, "ต้องแพ็คเสร็จก่อนจึงจะส่งได้")
    pl.sent_at = datetime.now(timezone.utc)
    pl.sent_by = actor.name
    db.commit()
    db.refresh(pl)
    return to_dict(pl)


@router.post("/{pl_id}/unsend")
def unsend_packing(pl_id: int, actor: Actor = Depends(require_packer), db: Session = Depends(get_db)):
    pl = get_or_404(db, pl_id)
    pl.sent_at = None
    pl.sent_by = None
    db.commit()
    db.refresh(pl)
    return to_dict(pl)


@router.delete("/{pl_id}")
def delete_packing(pl_id: int, actor: Actor = Depends(require_packer), db: Session = Depends(get_db)):
    pl = get_or_404(db, pl_id)
    if pl.sent_at:
        raise HTTPException(409, "ส่งให้ฝ่ายขายแล้ว ลบไม่ได้")
    db.delete(pl)
    db.commit()
    return {"ok": True}
