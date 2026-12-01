"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AdminShell } from "@/components/dashboard";

const days = {
  Monday: "Seg",
  Tuesday: "Ter",
  Wednesday: "Qua",
  Thursday: "Qui",
  Friday: "Sex",
  Saturday: "Sáb",
  Sunday: "Dom",
} as const;
function Icon({ name }: { name: string }) {
  return (
    <Image
      src={`/figma-classes/${name}`}
      alt=""
      width={14}
      height={14}
      aria-hidden
    />
  );
}
export function ClassesPage() {
  const staff = useQuery(api.classes.getStaffClasses);
  const classes = staff?.classes;
  const teachers = useQuery(api.teachers.getAllTeachers);
  const unities = useQuery(api.unities.getAllUnities);
  const [type, setType] = useState("all");
  const [level, setLevel] = useState("all");
  const [teacherId, setTeacherId] = useState("all");
  const [unitId, setUnitId] = useState("all");
  const teacherById = useMemo(
    () => new Map((teachers ?? []).map((x) => [x._id, x.name])),
    [teachers],
  );
  const unityById = useMemo(
    () => new Map((unities ?? []).map((x) => [x._id, x.name ?? x.address])),
    [unities],
  );
  const filtered = (classes ?? []).filter(
    (item) =>
      (type === "all" || item.classType === type) &&
      (level === "all" || item.level === level) &&
      (teacherId === "all" || item.teacherIds.some((id) => id === teacherId)) &&
      (unitId === "all" || item.unityIds.some((id) => id === unitId)),
  );
  const action = staff?.isAdmin ? (
    <>
      <Link className="button primary" href="/aulas/nova">
        <Icon name="plus.svg" />
        Criar Aula
      </Link>
    </>
  ) : undefined;
  return (
    <AdminShell
      title={staff?.isAdmin === false ? "Aulas" : "Gestão de Aulas"}
      breadcrumb="Aulas"
      actions={action}
      teacher={staff?.isAdmin === false}
    >
      <main className="classes-content">
        <section className="filters-bar">
          <label className="filter-select">
            <span>Tipo:</span>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">Todos</option>
              <option>GI</option>
              <option>NOGI</option>
            </select>
          </label>
          <label className="filter-select">
            <span>Nível:</span>
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="all">Todos</option>
              <option value="Beginner">Iniciante</option>
              <option value="Advanced">Avançado</option>
            </select>
          </label>
          <label className="filter-select">
            <span>Professor:</span>
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
            >
              <option value="all">Todos</option>
              {(teachers ?? []).map((x) => (
                <option value={x._id} key={x._id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-select">
            <span>Unidade:</span>
            <select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
              <option value="all">Todas</option>
              {(unities ?? []).map((x) => (
                <option value={x._id} key={x._id}>
                  {x.name ?? x.address}
                </option>
              ))}
            </select>
          </label>
        </section>
        <section className="classes-table-card">
          <div className="table-scroll">
            <table className="classes-table">
              <thead>
                <tr>
                  <th>Aula</th>
                  <th>Tipo</th>
                  <th>Nível</th>
                  <th>Professores</th>
                  <th>Unidade</th>
                  <th>Dias da Semana</th>
                  <th>Horário</th>
                  <th>Duração</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <Link
                        className="class-title-link"
                        href={`/aulas/${item._id}`}
                      >
                        <strong>
                          {item.classType} ·{" "}
                          {item.level === "Beginner"
                            ? "Iniciantes"
                            : "Avançados"}
                        </strong>
                      </Link>
                    </td>
                    <td>
                      <span
                        className={`class-type ${item.classType.toLowerCase()}`}
                      >
                        {item.classType}
                      </span>
                    </td>
                    <td>
                      {item.level === "Beginner" ? "Iniciante" : "Avançado"}
                    </td>
                    <td>
                      {item.teacherIds
                        .map((id) => teacherById.get(id))
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </td>
                    <td>
                      {item.unityIds
                        .map((id) => unityById.get(id))
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </td>
                    <td>
                      <div className="weekday-list">
                        {item.weekDays.map((day) => (
                          <span key={day}>{days[day]}</span>
                        ))}
                      </div>
                    </td>
                    <td className="class-time">{item.startHour}</td>
                    <td>{item.duration}</td>
                    <td>
                      <div className="row-actions">
                        <Link
                          href={`/aulas/${item._id}`}
                          title="Ver histórico da aula"
                          aria-label="Ver histórico da aula"
                        >
                          <Icon name="file-list.svg" />
                        </Link>
                        {staff?.isAdmin && (
                          <Link
                            href={`/aulas/${item._id}/editar`}
                            title="Editar aula"
                            aria-label="Editar aula"
                          >
                            <Icon name="edit.svg" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {classes === undefined ||
          teachers === undefined ||
          unities === undefined ? (
            <div className="students-empty">
              <strong>Carregando aulas...</strong>
            </div>
          ) : filtered.length === 0 ? (
            <div className="students-empty">
              <strong>Nenhuma aula encontrada</strong>
              <span>
                {staff?.isAdmin
                  ? "Crie a primeira aula recorrente."
                  : "As aulas atribuídas a você aparecerão aqui."}
              </span>
            </div>
          ) : (
            <div className="students-pagination">
              <span>
                Mostrando {filtered.length} de {classes.length} aulas
              </span>
            </div>
          )}
        </section>
      </main>
    </AdminShell>
  );
}
