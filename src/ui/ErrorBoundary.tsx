import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

// Исключение в любом UI-компоненте не должно уносить за собой весь кадр:
// без границы React снимает всё дерево, вместе с canvas и живым движком.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ui] сбой интерфейса', error, info.componentStack)
  }

  reset = () => this.setState({ error: null })

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-8 text-center pointer-events-auto">
        <div>
          <div className="text-red-500 text-xl mb-2">Сбой интерфейса</div>
          <div className="text-stone-400 text-sm max-w-lg break-words">{String(error.message ?? error)}</div>
          <div className="text-stone-500 text-xs mt-3">Мир продолжает работать. Можно попробовать продолжить или перезагрузить страницу.</div>
          <div className="mt-4 flex gap-2 justify-center">
            <button className="btn good" onClick={this.reset}>
              Продолжить
            </button>
            <button className="btn" onClick={() => window.location.reload()}>
              Перезагрузить
            </button>
          </div>
        </div>
      </div>
    )
  }
}
