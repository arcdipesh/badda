import '@fontsource-variable/baloo-2/index.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import { render } from 'preact';
import { App } from './app';
import { keepInStep } from './keep';
import './style.css';

const page = document.getElementById('app')!;
// The picture of the page makes room for the page.
page.textContent = '';
render(<App />, page);
keepInStep();
