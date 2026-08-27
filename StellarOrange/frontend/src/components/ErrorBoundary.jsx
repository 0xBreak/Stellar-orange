import React from "react";

/**
 * Ловит непойманные ошибки рендера (например, неожиданный формат данных
 * от контракта) и показывает fallback вместо белого экрана + краша всего SPA.
 * Требование "Error handling & loading states" / production-ready practices.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // В проде тут был бы вызов внешнего логгера (Sentry и т.п.)
    console.error("Unhandled UI error:", error, info);
  }

  handleReset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <div className="app-shell">
          <div className="card">
            <h2 className="card-title">Что-то пошло не так</h2>
            <div className="error-banner">{String(this.state.error.message || this.state.error)}</div>
            <button className="btn btn-ghost" onClick={this.handleReset}>
              Попробовать снова
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
