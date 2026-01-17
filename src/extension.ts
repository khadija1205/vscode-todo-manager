import * as vscode from 'vscode';
import { todoProvider } from './todoProvider';
import { TodoService } from './todoService';

export function activate(context: vscode.ExtensionContext) {
    console.log('Todo Manager extension is now active');

    // initializing Services
    const todoService = new TodoService(context);
    const todoprovider = new todoProvider(todoService);

    // register TreeView
    const treeView = vscode.window.createTreeView('todoView', {
        treeDataProvider: todoprovider,
        showCollapseAll: true
    });

    // registering commands

    const addTodoCommand = vscode.commands.registerCommand('todoManager.addTodo', async () => {
        try {
            // Step 1: Get todo text
            const text = await vscode.window.showInputBox({
                prompt: 'Enter todo description',
                placeHolder: 'e.g., Fix authentication bug',
                validateInput: (value) => {
                    if (!value || value.trim().length === 0) {
                        return 'Todo text cannot be empty';
                    }
                    if (value.length > 200) {
                        return 'Todo text is too long (max 200 characters)';
                    }
                    return null;
                }
            });

            if (!text) {
                return;
            }

            // Step 2: Get priority
            const priority = await vscode.window.showQuickPick(
                [
                    { label: '🔴 High', value: 'high', description: 'Urgent tasks' },
                    { label: '🟡 Medium', value: 'medium', description: 'Important tasks' },
                    { label: '🟢 Low', value: 'low', description: 'Nice-to-have tasks' }
                ],
                {
                    placeHolder: 'Select priority',
                    title: 'Todo Priority'
                }
            );

            if (!priority) {
                return;
            }

            // Create basic todo
            const newTodo = await todoService.addTodo(text.trim(), priority.value as 'high' | 'medium' | 'low');

            // Step 3: Ask if they want to add optional fields
            const addMore = await vscode.window.showQuickPick(['Add due date and tags', 'Skip - Save as is'], {
                placeHolder: 'Would you like to add more details?'
            });

            if (addMore === 'Add due date and tags') {
                // Get due date
                const dueDateStr = await vscode.window.showInputBox({
                    prompt: 'Enter due date (optional)',
                    placeHolder: 'YYYY-MM-DD or leave empty',
                    validateInput: (value) => {
                        if (value && value.trim().length > 0) {
                            const date = new Date(value);
                            if (isNaN(date.getTime())) {
                                return 'Invalid date format. Use YYYY-MM-DD';
                            }
                        }
                        return null;
                    }
                });

                if (dueDateStr && dueDateStr.trim()) {
                    newTodo.dueDate = new Date(dueDateStr);
                }

                // Get tags
                const tagsStr = await vscode.window.showInputBox({
                    prompt: 'Enter tags (optional)',
                    placeHolder: 'bug, urgent, frontend (comma-separated)'
                });

                if (tagsStr && tagsStr.trim()) {
                    newTodo.tags = tagsStr
                        .split(',')
                        .map((t) => t.trim())
                        .filter((t) => t.length > 0);
                }

                // Update the todo with new fields
                const todos = todoService.getTodos();
                const index = todos.findIndex((t) => t.id === newTodo.id);
                if (index !== -1) {
                    todos[index] = newTodo;
                    await (todoService as any).context.workspaceState.update('todos', todos);
                }
            }

            todoprovider.refresh();
            vscode.window.showInformationMessage(`✅ Todo added: ${text.trim()}`);
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to add todo: ${error}`);
        }
    });

    const toggleTodoCommand = vscode.commands.registerCommand('todoManager.toggleTodo', async (todoId: string) => {
        await todoService.toggleTodo(todoId);
        todoprovider.refresh();
    });

    const deleteTodoCommand = vscode.commands.registerCommand('todoManager.deleteTodo', async (todoItem: any) => {
        try {
            if (!todoItem || !todoItem.todo) {
                vscode.window.showErrorMessage('Invalid todo item');
                return;
            }

            const confirmation = await vscode.window.showWarningMessage(
                `Delete "${todoItem.todo.text}"?`,
                { modal: true },
                'Delete',
                'Cancel'
            );

            if (confirmation === 'Delete') {
                await todoService.deleteTodo(todoItem.todo.id);
                todoprovider.refresh();
                vscode.window.showInformationMessage('🗑️ Todo deleted');
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to delete todo: ${error}`);
        }
    });

    const editTodoCommand = vscode.commands.registerCommand('todoManager.editTodo', async (todoItem: any) => {
        try {
            if (!todoItem || !todoItem.todo) {
                vscode.window.showErrorMessage('Invalid todo item');
                return;
            }

            const newText = await vscode.window.showInputBox({
                prompt: 'Edit todo',
                value: todoItem.todo.text,
                validateInput: (value) => {
                    if (!value || value.trim().length === 0) {
                        return 'Todo text cannot be empty';
                    }
                    if (value.length > 200) {
                        return 'Todo text is too long (max 200 characters)';
                    }
                    return null;
                }
            });

            if (newText && newText.trim() !== todoItem.todo.text) {
                await todoService.updateTodo(todoItem.todo.id, newText.trim());
                todoprovider.refresh();
                vscode.window.showInformationMessage('✏️ Todo updated');
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to edit todo: ${error}`);
        }
    });

    const refreshCommand = vscode.commands.registerCommand('todoManager.refresh', () => {
        todoprovider.refresh();
        vscode.window.showInformationMessage('Todos refreshed');
    });

    const filterAllCommand = vscode.commands.registerCommand('todoManager.filterAll', () => {
        todoprovider.setFilter('all');
        vscode.window.showInformationMessage('Showing all todos');
    });

    const filterActiveCommand = vscode.commands.registerCommand('todoManager.filterActive', () => {
        todoprovider.setFilter('active');
        vscode.window.showInformationMessage('Showing active todos');
    });

    const filterCompletedCommand = vscode.commands.registerCommand('todoManager.filterCompleted', () => {
        todoprovider.setFilter('completed');
        vscode.window.showInformationMessage('Showing completed todos');
    });

    context.subscriptions.push(
        treeView,
        addTodoCommand,
        toggleTodoCommand,
        deleteTodoCommand,
        editTodoCommand,
        refreshCommand,
        filterAllCommand,
        filterActiveCommand,
        filterCompletedCommand
    );

    const disposable = vscode.commands.registerCommand('todo-manager.helloWorld', () => {
        vscode.window.showInformationMessage('Hello World from Todo Manager!');
    });

    context.subscriptions.push(disposable);
}

export function deactivate() {}
