import * as vscode from 'vscode';
import { Todo } from './models/todo';
import { generateId } from './utils/helpers';

export class TodoService {
    private context: vscode.ExtensionContext;
    private storageKey = 'todos';

    constructor(context: vscode.ExtensionContext) {
        this.context = context;
    }

    getTodos(): Todo[] {
        const todos = this.context.workspaceState.get<Todo[]>(this.storageKey, []);
        return todos;
    }

    async addTodo(text: string, priority: 'high' | 'medium' | 'low' = 'medium'): Promise<Todo> {
        const todos = this.getTodos();

        const newTodo: Todo = {
            id: generateId(),
            text: text,
            completed: false,
            priority: priority,
            createdAt: new Date()
        };

        todos.push(newTodo);
        await this.context.workspaceState.update(this.storageKey, todos);

        return newTodo;
    }

    async toggleTodo(id: string): Promise<void> {
        const todos = this.getTodos();
        const todo = todos.find((t) => t.id === id);

        if (todo) {
            todo.completed = !todo.completed;
            await this.context.workspaceState.update(this.storageKey, todos);
        }
    }

    async deleteTodo(id: string): Promise<void> {
        let todos = this.getTodos();

        todos = todos.filter((t) => t.id !== id);
        await this.context.workspaceState.update(this.storageKey, todos);
    }

    async updateTodo(id: string, text: string): Promise<void> {
        const todos = this.getTodos();
        const todo = todos.find((t) => t.id === id);

        if (todo) {
            todo.text = text;
            await this.context.workspaceState.update(this.storageKey, todos);
        }
    }
}
