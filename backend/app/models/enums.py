import enum


class UserRole(str, enum.Enum):
    super_admin = "super_admin"
    company_admin = "company_admin"
    manager = "manager"
    viewer = "viewer"


class Platform(str, enum.Enum):
    android = "android"
    windows = "windows"


class DeviceStatus(str, enum.Enum):
    online = "online"
    offline = "offline"
    disabled = "disabled"


class RecordingStatus(str, enum.Enum):
    uploaded = "uploaded"
    deleted = "deleted"
