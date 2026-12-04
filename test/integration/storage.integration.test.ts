import { beforeAll, describe, expect, it } from "vitest";
import { uploadServicePhotos } from "@/lib/infrastructure/storage";
import { createLocalAnonClient, signInLocalUser } from "./clients";
import { createIntegrationFixtures, FIXTURE_PASSWORD } from "./fixtures";

const fixture = { current: undefined as Awaited<ReturnType<typeof createIntegrationFixtures>> | undefined };

beforeAll(async () => {
  fixture.current = await createIntegrationFixtures();
});

describe("Storage privado y fotos de servicio", () => {
  it("permite cargar a usuarios autenticados y bloquea a anónimos", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);
    const path = `services/${current.appointments.completed.id}/ingreso/00000000-0000-4000-8000-000000000203.png`;
    const file = new ArrayBuffer(11);

    const upload = await client.storage.from("petstore").upload(path, file, { contentType: "image/png", upsert: true });
    expect(upload.error).toBeNull();

    const anonymous = createLocalAnonClient();
    const anonymousRead = await anonymous.storage.from("petstore").download(path);
    expect(anonymousRead.data).toBeNull();
    expect(anonymousRead.error).not.toBeNull();

    const anonymousUpload = await anonymous.storage.from("petstore").upload(
      `services/${current.appointments.completed.id}/ingreso/00000000-0000-4000-8000-000000000204.png`,
      file,
      { contentType: "image/png", upsert: true }
    );
    expect(anonymousUpload.data).toBeNull();
    expect(anonymousUpload.error).not.toBeNull();
  });

  it("restringe la lectura a citas accesibles y genera URLs firmadas", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.driver.email, FIXTURE_PASSWORD);
    const path = current.storagePaths[0];

    const denied = await client.storage.from("petstore").download(path);
    expect(denied.data).toBeNull();
    expect(denied.error).not.toBeNull();

    const { client: manager } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);
    const read = await manager.storage.from("petstore").download(path);
    expect(read.error).toBeNull();
    expect(read.data).not.toBeNull();

    const signed = await manager.storage.from("petstore").createSignedUrl(path, 60);
    expect(signed.error).toBeNull();
    expect(signed.data?.signedUrl).toContain("token=");
  });

  it("bloquea rutas fuera de services y separa fotos por momento", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.administrator.email, FIXTURE_PASSWORD);
    const invalid = await client.storage.from("petstore").upload("pets/integration.png", new ArrayBuffer(11), {
      contentType: "image/png",
      upsert: true
    });
    expect(invalid.data).toBeNull();
    expect(invalid.error).not.toBeNull();

    const photos = await client.rpc("registros_servicio_fotos_agregar", {
      p_registro_servicio_id: current.records.completed.id,
      p_fotos_ingreso: [current.storagePaths[0]],
      p_fotos_egreso: [current.storagePaths[1]]
    });
    expect(photos.error).toBeNull();

    const intake = await client.rpc("registros_servicio_fotos_listar", {
      p_registro_servicio_id: current.records.completed.id,
      p_momento: "ingreso"
    });
    expect(intake.error).toBeNull();
    expect(intake.data).toHaveLength(1);
    expect(intake.data?.[0].momento).toBe("ingreso");

    const completion = await client.rpc("registros_servicio_fotos_listar", {
      p_registro_servicio_id: current.records.completed.id,
      p_momento: "egreso"
    });
    expect(completion.error).toBeNull();
    expect(completion.data).toHaveLength(1);
    expect(completion.data?.[0].momento).toBe("egreso");

    const invalidMoment = await client.rpc("registros_servicio_fotos_listar", {
      p_registro_servicio_id: current.records.completed.id,
      p_momento: "otro"
    });
    expect(invalidMoment.data).toBeNull();
    expect(invalidMoment.error?.code).toBe("PV001");
    expect(invalidMoment.error?.message).toBe("MOMENTO_FOTO_INVALIDO");
  });

  it("valida MIME, tamaño y prefijo de las fotos de aplicación", async () => {
    const uploaded: string[] = [];
    const storage = { upload: async (path: string) => { uploaded.push(path); } };
    const image = new File(["image"], "photo.png", { type: "image/png" });
    const paths = await uploadServicePhotos([image], 42, "ingreso", storage);

    expect(paths[0]).toMatch(/^services\/42\/ingreso\/.+\.png$/);
    expect(uploaded).toEqual(paths);

    await expect(uploadServicePhotos([new File(["text"], "notes.txt", { type: "text/plain" })], 42, "ingreso", storage))
      .rejects.toThrow("Cada foto debe ser JPG, PNG o WebP de máximo 10 MB.");
    await expect(uploadServicePhotos([new File([new Uint8Array(10 * 1024 * 1024 + 1)], "large.png", { type: "image/png" })], 42, "egreso", storage))
      .rejects.toThrow("Cada foto debe ser JPG, PNG o WebP de máximo 10 MB.");
  });
});
