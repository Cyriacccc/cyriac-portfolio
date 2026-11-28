import { Component } from "react";

/**
 * Filet de sécurité : si une partie de la page plante (par exemple la version
 * 3D, ou la traduction automatique du navigateur qui modifie la page), on
 * affiche `fallback` au lieu d'un écran noir.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error("[Puits] Plantage intercepté, affichage de la version classique :", error);
  }

  render() {
    return this.state.error ? this.props.fallback : this.props.children;
  }
}
