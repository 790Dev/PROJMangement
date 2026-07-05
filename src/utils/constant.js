export const UserRolesEnum = {
    ADMIN : 'admin',
    PROJECt_ADMIN: "project_admin",
    MEMBER: "member"
}

export const AbvailableUserRole = Object.values(UserRolesEnum)

export const TaskEnum = {
    TODO : "todo",
    IN_PROGRESS: "in_progress",
    DONE: "done"
}

export const AbvailableTaskStatus = Object.values(TaskEnum)