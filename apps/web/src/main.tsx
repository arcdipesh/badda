import '@fontsource-variable/baloo-2/index.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import { render } from 'preact';
import { App } from './app';
import { keepInStep } from './keep';
import './style.css';

render(<App />, document.getElementById('app')!);
keepInStep();
