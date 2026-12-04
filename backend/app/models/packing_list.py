from sqlalchemy import Column, DateTime, Integer, String, Text
from sqlalchemy.sql import func

from app.database.connection import Base


class PackingList(Base):
    """Packing list ที่ฝ่ายแพ็คทำ (1 ใบต่อ 1 PO + SO) รายการและกล่องเก็บเป็น JSON"""

    __tablename__ = "packing_lists"

    id = Column(Integer, primary_key=True, index=True)
    no = Column(String(20), unique=True, nullable=False)
    po = Column(String(255), nullable=False, index=True)
    so = Column(String(50), nullable=False, index=True)
    customer = Column(String(255), nullable=False, default="")
    status = Column(String(20), nullable=False, default="working")  # working / done
    lines_json = Column(Text, nullable=False, default="[]")
    boxes_json = Column(Text, nullable=False, default="[]")
    created_by = Column(String(100), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
    sent_at = Column(DateTime(timezone=True), nullable=True)  # ส่งให้ฝ่ายขายแล้ว
    sent_by = Column(String(100), nullable=True)
