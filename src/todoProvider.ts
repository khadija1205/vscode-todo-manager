import * as vscode from 'vscode';
import { Todo } from './models/todo';
import { TodoService } from './todoService';

export class todoProvider implements vscode.TreeDataProvider<TodoItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<TodoItem | undefined | null | void> = new vscode.EventEmitter<
        TodoItem | undefined | null | void
    >();
    readonly onDidChangeTreeData?: vscode.Event<TodoItem | undefined | null | void> = this._onDidChangeTreeData.event;

    private filter: 'all' | 'active' | 'completed' = 'all';

    constructor(private todoService: TodoService) {}

    setFilter(filter: 'all' | 'active' | 'completed'): void {
        this.filter = filter;
        this.refresh();
    }

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: TodoItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: TodoItem): Thenable<TodoItem[]> {
        if (!element) {
            return Promise.resolve(this.getSections());
        } else if (element.contextValue === 'section') {
            return Promise.resolve(this.getTodosForSection(element.label as string));
        }

        return Promise.resolve([]);
    }

    private getSections(): TodoItem[] {
        const todos = this.todoService.getTodos();

        let filteredTodos = todos;
        if (this.filter === 'active') {
            filteredTodos = todos.filter((t) => !t.completed);
        } else if (this.filter === 'completed') {
            filteredTodos = todos.filter((t) => t.completed);
        }

        const totalTodos = todos.length;
        const activeTodos = todos.filter((t) => !t.completed).length;
        const completedTodos = todos.filter((t) => t.completed).length;
        const highPriorityTodos = todos.filter((t) => !t.completed && t.priority === 'high').length;

        // Create stats item
        const statsItem = new TodoItem(
            `📊 ${activeTodos} active • ${completedTodos} completed`,
            vscode.TreeItemCollapsibleState.None,
            'stats'
        );

        if (highPriorityTodos > 0) {
            statsItem.description = `🔴 ${highPriorityTodos} urgent`;
        }

        statsItem.tooltip = `Total: ${totalTodos} todos\nActive: ${activeTodos}\nCompleted: ${completedTodos}\nHigh Priority: ${highPriorityTodos}`;

        const highCount = todos.filter((t) => !t.completed && t.priority === 'high').length;
        const mediumCount = todos.filter((t) => !t.completed && t.priority === 'medium').length;
        const lowCount = todos.filter((t) => !t.completed && t.priority === 'low').length;
        const completedCount = todos.filter((t) => t.completed).length;

        const sections: TodoItem[] = [];

        if (this.filter !== 'completed') {
            if (highCount > 0) {
                sections.push(
                    new TodoItem(`HIGH PRIORITY (${highCount})`, vscode.TreeItemCollapsibleState.Expanded, 'section')
                );
            }
        }

        if (mediumCount > 0) {
            sections.push(
                new TodoItem(`MEDIUM PRIORITY (${mediumCount})`, vscode.TreeItemCollapsibleState.Expanded, 'section')
            );
        }

        if (lowCount > 0) {
            sections.push(
                new TodoItem(`LOW PRIORITY (${lowCount})`, vscode.TreeItemCollapsibleState.Expanded, 'section')
            );
        }
        if (this.filter !== 'active' && completedCount > 0) {
            sections.push(
                new TodoItem(`✅ COMPLETED (${completedCount})`, vscode.TreeItemCollapsibleState.Collapsed, 'section')
            );
        }

        if (sections.length === 0) {
            const emptyItem = new TodoItem(
                this.filter === 'completed' ? 'No completed todos' : 'No todos yet',
                vscode.TreeItemCollapsibleState.None,
                'empty'
            );
            emptyItem.description = this.filter === 'all' ? 'Click + to add one' : '';
            emptyItem.iconPath = new vscode.ThemeIcon('inbox');
            sections.push(emptyItem);
        }
        if (totalTodos > 0) {
            sections.unshift(statsItem);
        }

        return sections;
    }

    private getTodosForSection(sectionLabel: string): TodoItem[] {
        const todos = this.todoService.getTodos();
        let filteredTodos: Todo[] = [];

        if (sectionLabel.includes('HIGH')) {
            filteredTodos = todos.filter((t) => !t.completed && t.priority === 'high');
        } else if (sectionLabel.includes('MEDIUM')) {
            filteredTodos = todos.filter((t) => !t.completed && t.priority === 'medium');
        } else if (sectionLabel.includes('LOW')) {
            filteredTodos = todos.filter((t) => !t.completed && t.priority === 'low');
        } else if (sectionLabel.includes('COMPLETED')) {
            filteredTodos = todos.filter((t) => t.completed);
        }

        return filteredTodos.map((todo) => {
            const item = new TodoItem(todo.text, vscode.TreeItemCollapsibleState.None, 'todo', todo);

            // Set icon with color
            if (todo.completed) {
                item.iconPath = new vscode.ThemeIcon('pass-filled', new vscode.ThemeColor('testing.iconPassed'));
            } else {
                const iconColor =
                    todo.priority === 'high'
                        ? new vscode.ThemeColor('errorForeground')
                        : todo.priority === 'medium'
                        ? new vscode.ThemeColor('editorWarning.foreground')
                        : new vscode.ThemeColor('editorInfo.foreground');

                item.iconPath = new vscode.ThemeIcon('circle-outline', iconColor);
            }

            // Build description (metadata shown on right side)
            const descriptionParts: string[] = [];

            // Add priority badge
            if (!todo.completed) {
                const priorityEmoji = todo.priority === 'high' ? '🔴' : todo.priority === 'medium' ? '🟡' : '🟢';
                descriptionParts.push(priorityEmoji);
            }

            // Add due date if exists
            if (todo.dueDate) {
                const dueDate = new Date(todo.dueDate);
                const today = new Date();
                const isOverdue = dueDate < today && !todo.completed;
                const dateStr = dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

                if (isOverdue) {
                    descriptionParts.push(`⚠️ ${dateStr}`);
                } else {
                    descriptionParts.push(`📅 ${dateStr}`);
                }
            }

            // Add tags if exists
            if (todo.tags && todo.tags.length > 0) {
                descriptionParts.push(`🏷️ ${todo.tags.join(', ')}`);
            }

            // Add completed checkmark
            if (todo.completed) {
                descriptionParts.push('✓');
            }

            item.description = descriptionParts.join(' • ');

            // Add tooltip with full details
            item.tooltip = new vscode.MarkdownString();
            item.tooltip.appendMarkdown(`**${todo.text}**\n\n`);
            item.tooltip.appendMarkdown(`Priority: ${todo.priority.toUpperCase()}\n\n`);
            item.tooltip.appendMarkdown(`Status: ${todo.completed ? '✅ Completed' : '⏳ Active'}\n\n`);

            if (todo.dueDate) {
                item.tooltip.appendMarkdown(`Due: ${new Date(todo.dueDate).toLocaleDateString()}\n\n`);
            }

            if (todo.tags && todo.tags.length > 0) {
                item.tooltip.appendMarkdown(`Tags: ${todo.tags.join(', ')}\n\n`);
            }

            item.tooltip.appendMarkdown(`Created: ${new Date(todo.createdAt).toLocaleDateString()}`);

            return item;
        });
    }
}

export class TodoItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly contextValue: string,
        public readonly todo?: Todo
    ) {
        super(label, collapsibleState);

        if (contextValue === 'todo' && todo) {
            this.command = {
                command: 'todoManager.toggleTodo',
                title: 'Toggle Todo',
                arguments: [todo.id]
            };
        }
    }
}
