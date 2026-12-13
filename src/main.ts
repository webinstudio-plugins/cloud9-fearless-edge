import './styles/main.css';
import { mountFearlessEdgeApp } from './ui/app.ts';

const root = document.getElementById('app');
if (root) {
  mountFearlessEdgeApp(root);
}
