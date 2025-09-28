// index.js
import express from "express";
import { conectarDB } from "./db.js";
import materiasRouter from "./materias.js";
import alumnosRouter from "./alumnos.js";

const app = express();
app.use(express.json());

// Esperar la conexión antes de montar rutas y escuchar
await conectarDB();

app.use("/materias", materiasRouter);
app.use("/alumnos", alumnosRouter);

app.get("/", (_req, res) => res.json({ ok: true, msg: "API Programación 4 - TP2" }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`API lista en http://localhost:${PORT}`));
