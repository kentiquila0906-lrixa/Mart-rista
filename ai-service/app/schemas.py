from __future__ import annotations

from typing import Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field, field_validator

CollegeCode = Literal["CEAC", "CAS", "CBGA", "CED", "CHS"]
ConditionTag = Literal["Brand New", "Like New", "Good", "Fair"]


class EmbedListingRequest(BaseModel):
    listing_id: UUID
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, min_length=1, max_length=4000)
    course_code: Optional[str] = Field(default=None, max_length=20)
    price: Optional[float] = Field(default=None, ge=0)
    condition_tag: Optional[ConditionTag] = None


class EmbedListingResponse(BaseModel):
    listing_id: UUID
    embedding_dimensions: int
    anomaly_score: float = Field(ge=0.0, le=1.0)
    anomaly_reason: Optional[str] = None
    status: str


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=300)
    college_code: Optional[CollegeCode] = None
    course_id: Optional[UUID] = None
    condition_tag: Optional[ConditionTag] = None
    min_rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    limit: int = Field(default=20, ge=1, le=50)
    offset: int = Field(default=0, ge=0)

    @field_validator("query")
    @classmethod
    def strip_query(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Search query cannot be blank.")
        return cleaned


class SearchListingItem(BaseModel):
    listing_id: UUID
    title: str
    price: float
    quantity: int = 1
    condition_tag: str
    image_url: Optional[str] = None
    image_urls: list[str] = Field(default_factory=list)
    seller_id: UUID
    credibility_score: float
    subject_tag: Optional[str] = None
    course_tags: list[str] = Field(default_factory=list)
    course_code: Optional[str] = None
    college_code: Optional[str] = None
    similarity_score: float


class SearchResponse(BaseModel):
    query: str
    count: int
    limit: int
    offset: int
    results: list[SearchListingItem]


class RecalculateCredibilityRequest(BaseModel):
    user_id: UUID


class RecalculateCredibilityResponse(BaseModel):
    user_id: UUID
    credibility_score: float = Field(ge=1.0, le=5.0)
    completed_transactions: int
    review_count: int
    average_rating: Optional[float] = None
    safety_flags: int
    account_status: str
