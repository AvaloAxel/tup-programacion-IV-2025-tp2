// ejercicio-03/index.js
import express from "express";
import mysql from "mysql2/promise";

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Helpers (mismo comportamiento que en memoria)
const nombreValido = (s) => typeof s === "string" && s.trim().length > 0;
const boolFrom = (v) => (typeof v === "boolean" ? v : String(v).toLowerCase() === "true");

// Pool de conexiones (usa tu .env)
const pool = mysql.createPool({
  host: process.env.DB_HOST ?? "localhost",
  user: process.env.DB_USER ?? "root",
  password: process.env.DB_PASS ?? "",
  database: process.env.DB_NAME ?? "programacion_4",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Existe nombre (case-insensitive). Si excluirId viene, lo excluye (para update).
async function existeNombre(nombre, excluirId = null) {
  const sql = excluirId
    ? "SELECT 1 FROM ejercicio_2 WHERE LOWER(nombre)=LOWER(?) AND id <> ? LIMIT 1"
    : "SELECT 1 FROM ejercicio_2 WHERE LOWER(nombre)=LOWER(?) LIMIT 1";
  const params = excluirId ? [nombre.trim(), excluirId] : [nombre.trim()];
  const [rows] = await pool.execute(sql, params);
  return rows.length > 0;
}

// CREATE
app.post("/tareas", async (req, res) => {
  try {
    const { nombre, completada } = req.body || {};

    if (!nombreValido(nombre)) {
      return res.status(400).json({ ok: false, msg: "nombre requerido (string no vacío)" });
    }
    if (await existeNombre(nombre)) {
      return res.status(409).json({ ok: false, msg: "ya existe una tarea con ese nombre" });
    }

    const comp = completada === undefined ? 0 : (boolFrom(completada) ? 1 : 0);

    const [result] = await pool.execute(
      "INSERT INTO ejercicio_2 (nombre, completada) VALUES (?, ?)",
      [nombre.trim(), comp]
    );

    // Igual que tu versión en memoria
    return res.status(201).json({ ok: true, id: result.insertId });
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ ok: false, msg: "ya existe una tarea con ese nombre" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

// READ ALL (con filtro ?completada=true|false)
// ⚠️ Mantengo la forma original: responde el array "pelado" (no {ok:true,data})
app.get("/tareas", async (req, res) => {
  try {
    const { completada } = req.query;

    if (completada === undefined) {
      const [rows] = await pool.execute(
        "SELECT id, nombre, completada FROM ejercicio_2 ORDER BY id DESC"
      );
      return res.json(rows.map(r => ({ ...r, completada: !!r.completada })));
    }

    const target = boolFrom(completada) ? 1 : 0;
    const [rows] = await pool.execute(
      "SELECT id, nombre, completada FROM ejercicio_2 WHERE completada = ? ORDER BY id DESC",
      [target]
    );
    return res.json(rows.map(r => ({ ...r, completada: !!r.completada })));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

// READ ONE
app.get("/tareas/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, msg: "id inválido" });
    }
    const [rows] = await pool.execute(
      "SELECT id, nombre, completada FROM ejercicio_2 WHERE id = ?",
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ ok: false, msg: "no encontrada" });

    const t = rows[0];
    t.completada = !!t.completada;
    return res.json(t);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

// UPDATE (nombre y/o completada)
app.put("/tareas/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, msg: "id inválido" });
    }

    // existe?
    const [exists] = await pool.execute("SELECT 1 FROM ejercicio_2 WHERE id = ? LIMIT 1", [id]);
    if (exists.length === 0) return res.status(404).json({ ok: false, msg: "no encontrada" });

    const { nombre, completada } = req.body || {};
    if (nombre !== undefined) {
      if (!nombreValido(nombre)) return res.status(400).json({ ok: false, msg: "nombre inválido" });
      if (await existeNombre(nombre, id)) {
        return res.status(409).json({ ok: false, msg: "ya existe una tarea con ese nombre" });
      }
    }

    const sets = [];
    const params = [];
    if (nombre !== undefined) {
      sets.push("nombre = ?");
      params.push(nombre.trim());
    }
    if (completada !== undefined) {
      sets.push("completada = ?");
      params.push(boolFrom(completada) ? 1 : 0);
    }
    if (sets.length === 0) return res.json({ ok: true }); // sin cambios

    params.push(id);
    await pool.execute(`UPDATE ejercicio_2 SET ${sets.join(", ")} WHERE id = ?`, params);

    return res.json({ ok: true });
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ ok: false, msg: "ya existe una tarea con ese nombre" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

// DELETE
app.delete("/tareas/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, msg: "id inválido" });
    }

    const [result] = await pool.execute("DELETE FROM ejercicio_2 WHERE id = ?", [id]);
    if (result.affectedRows === 0) return res.status(404).json({ ok: false, msg: "no encontrada" });

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

app.listen(PORT, () => {
  console.log(`API tareas lista en http://localhost:${PORT}`);
});
