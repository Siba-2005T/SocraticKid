"""
Agents Module - Quản lý toàn bộ AI Agents và Prompts của hệ thống SocraticKid.
"""

from .agent_prompts import (
    build_orchestrator_prompt,
    build_specialized_agent_prompt,
    build_reviewer_prompt,
    _format_history,
)
from .reviewer import LocalReviewerAgent, ReviewResult
from .orchestrator import OrchestratorAgent, RoutingResult

__all__ = [
    "build_orchestrator_prompt",
    "build_specialized_agent_prompt",
    "build_reviewer_prompt",
    "_format_history",
    "LocalReviewerAgent",
    "ReviewResult",
    "OrchestratorAgent",
    "RoutingResult",
]
