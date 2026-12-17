import { useState } from "react";
import { useMutation } from "convex/react";
import {
  Button,
  Card,
  Choose,
  DateField,
  Field,
  Notice,
  Page,
  Title,
  useTask,
} from "@/components/ui";
import { api, BELTS, BELT_LABELS, type Belt } from "@/lib/data";
import { AccountPrivacy } from "@/components/account-privacy";

export function AcademyOnboarding({
  name,
  email,
}: {
  name: string;
  email: string;
}) {
  const bootstrap = useMutation(api.onboarding.bootstrapAcademyAdmin);
  const task = useTask();
  const [belt, setBelt] = useState<Belt>("White");
  const [form, setForm] = useState({
    adminName: name,
    adminPhone: "",
    adminDegree: "0",
    gymName: "",
    teamName: "",
    cnpj: "",
    gymPhone: "",
    contactEmail: email,
    founded: "",
    unityName: "",
    unityAddress: "",
  });
  function field(key: keyof typeof form, label: string) {
    return (
      <Field
        label={label}
        value={form[key]}
        onChangeText={(value) => setForm({ ...form, [key]: value })}
      />
    );
  }
  return (
    <Page>
      <Title>Configure sua academia</Title>
      <Card title="Responsável">
        {field("adminName", "Nome")}
        {field("adminPhone", "Telefone")}
        <Choose
          label="Faixa"
          value={belt}
          onChange={setBelt}
          options={BELTS.map((value) => ({ value, label: BELT_LABELS[value] }))}
        />
        {field("adminDegree", "Grau")}
      </Card>
      <Card title="Academia">
        {field("gymName", "Nome da academia")}
        {field("teamName", "Equipe")}
        {field("cnpj", "CNPJ")}
        {field("gymPhone", "Telefone")}
        {field("contactEmail", "E-mail")}
        <DateField
          label="Fundação"
          value={form.founded}
          onChange={(value) => setForm({ ...form, founded: value })}
        />
      </Card>
      <Card title="Primeira unidade">
        {field("unityName", "Nome da unidade")}
        {field("unityAddress", "Endereço")}
      </Card>
      <Notice error={task.error} />
      <Button
        label="Salvar academia"
        disabled={task.busy || !form.gymName.trim() || !form.unityName.trim()}
        onPress={() =>
          void task.run(() =>
            bootstrap({
              ...form,
              adminBelt: belt,
              adminDegree: Number(form.adminDegree),
            }),
          )
        }
      />
      <AccountPrivacy />
    </Page>
  );
}
