// materias.js
import { Router } from "express";
import { db } from "./db.js";
import { nombreNoVacio, idValido } from "./validaciones.js";

const router = Router();

// Crear materia (nombre único)
router.post("/", async (req, res) => {
  try {
    const { nombre } = req.body || {};
    if (!nombreNoVacio(nombre)) return res.status(400).json({ ok: false, msg: "nombre requerido" });

    const [dup] = await db.execute(
      "SELECT 1 FROM ejer_3_materias WHERE nombre = ? LIMIT 1",
      [nombre.trim()]
    );
    if (dup.length) return res.status(409).json({ ok: false, msg: "ya existe la materia" });

    const [r] = await db.execute(
      "INSERT INTO ejer_3_materias (nombre) VALUES (?)",
      [nombre.trim()]
    );
    res.status(201).json({ ok: true, id: r.insertId });
  } catch (e) {
    if (e?.code === "ER_DUP_ENTRY") return res.status(409).json({ ok: false, msg: "ya existe la materia" });
    console.error(e);
    res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

// Listar materias
router.get("/", async (_req, res) => {
  try {
    const [rows] = await db.execute("SELECT id, nombre FROM ejer_3_materias ORDER BY nombre");
    res.json({ ok: true, data: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

// Leer una
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  if (!idValido(id)) return res.status(400).json({ ok: false, msg: "id inválido" });
  const [rows] = await db.execute("SELECT id, nombre FROM ejer_3_materias WHERE id = ?", [id]);
  if (!rows.length) return res.status(404).json({ ok: false, msg: "no encontrada" });
  res.json({ ok: true, data: rows[0] });
});

// Modificar nombre
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre } = req.body || {};
    if (!idValido(id)) return res.status(400).json({ ok: false, msg: "id inválido" });
    if (!nombreNoVacio(nombre)) return res.status(400).json({ ok: false, msg: "nombre inválido" });

    const [dup] = await db.execute(
      "SELECT 1 FROM ejer_3_materias WHERE nombre = ? AND id <> ? LIMIT 1",
      [nombre.trim(), id]
    );
    if (dup.length) return res.status(409).json({ ok: false, msg: "ya existe la materia" });

    const [r] = await db.execute(
      "UPDATE ejer_3_materias SET nombre = ? WHERE id = ?",
      [nombre.trim(), id]
    );
    if (!r.affectedRows) return res.status(404).json({ ok: false, msg: "no encontrada" });
    res.json({ ok: true });
  } catch (e) {
    if (e?.code === "ER_DUP_ENTRY") return res.status(409).json({ ok: false, msg: "ya existe la materia" });
    console.error(e);
    res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

export default router;
