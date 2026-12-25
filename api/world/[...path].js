import express from 'express';
import { createWorldWeatherRouter } from '../../server/world-weather.mjs';

const app = express();
app.use(createWorldWeatherRouter());
export default app;
