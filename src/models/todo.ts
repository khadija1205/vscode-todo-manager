export interface Todo {
    id: string;
    text: string;
    completed: boolean;
    priority: 'high' | 'medium' | 'low';
    createdAt: Date;
    dueDate?: Date;
    tags?: string[];
}

export type TodoPriority = 'high' | 'medium' | 'low';
