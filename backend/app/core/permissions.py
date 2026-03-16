from enum import IntEnum


class GroupRole(IntEnum):
    MEMBER = 1
    MODERATOR = 2
    ADMIN = 3
    OWNER = 4


ROLE_LEVELS: dict[str, int] = {
    "member": GroupRole.MEMBER,
    "moderator": GroupRole.MODERATOR,
    "admin": GroupRole.ADMIN,
    "owner": GroupRole.OWNER,
}


def get_role_level(role: str) -> int:
    return ROLE_LEVELS.get(role, 0)


def has_permission(user_role: str, required_role: str) -> bool:
    return get_role_level(user_role) >= get_role_level(required_role)


def can_manage_messages(role: str) -> bool:
    return get_role_level(role) >= GroupRole.MODERATOR


def can_manage_rooms(role: str) -> bool:
    return get_role_level(role) >= GroupRole.ADMIN


def can_manage_members(role: str) -> bool:
    return get_role_level(role) >= GroupRole.ADMIN


def can_manage_group(role: str) -> bool:
    return get_role_level(role) >= GroupRole.OWNER
