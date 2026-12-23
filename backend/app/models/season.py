"""Additive tables. Legacy operations remain accessible outside a season."""

from datetime import datetime
from sqlalchemy import Column, Date, DateTime, Float, ForeignKey, Integer, JSON, String, UniqueConstraint
from app.database import Base


class Season(Base):
    __tablename__ = "seasons"
    __table_args__ = (UniqueConstraint("estate_id", "name"),)
    id = Column(Integer, primary_key=True)
    estate_id = Column(Integer, ForeignKey("estates.id"), nullable=False, index=True)
    active_estate = Column(Integer, unique=True)
    name = Column(String(80), nullable=False)
    opened = Column(DateTime, default=datetime.utcnow)
    closed = Column(DateTime)
    target = Column(Float, nullable=False)
    rate = Column(Float)
    days = Column(Integer, nullable=False)
    sample_goal = Column(Integer, nullable=False)
    interval = Column(Integer, nullable=False)
    finished = Column(JSON, default=list)
    snapshot = Column(JSON)


class SeasonEntry(Base):
    __tablename__ = "season_entries"
    id = Column(Integer, primary_key=True)
    season_id = Column(Integer, ForeignKey("seasons.id"), nullable=False, index=True)
    kind = Column(String(20), nullable=False)
    section_id = Column(Integer, index=True)
    day = Column(Date, nullable=False)
    data = Column(JSON, nullable=False)
    recorded = Column(DateTime, default=datetime.utcnow)
    unique_key = Column(String(150), unique=True)


class SamplePoint(Base):
    __tablename__ = "sample_points"
    analysis_id = Column(Integer, ForeignKey("image_analyses.id", ondelete="CASCADE"), primary_key=True)
    location = Column(String(80), nullable=False)
