import { Component } from 'react'

// Atrapa errores de carga de GLBs (404, parseo) dentro del Canvas
// y renderiza un fallback 3D en su lugar.
export class ErrorBoundary extends Component {
  state = { error: false }

  static getDerivedStateFromError() {
    return { error: true }
  }

  componentDidCatch(err) {
    this.props.onError?.(err)
  }

  render() {
    if (this.state.error) return this.props.fallback ?? null
    return this.props.children
  }
}
