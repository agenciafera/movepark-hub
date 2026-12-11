import { describe, expect, it } from "vitest";
import {
  contactNote,
  extractEmails,
  extractPhones,
  prospectWhatsappUrl,
} from "./prospectContact.logic";

describe("extractPhones", () => {
  it("tira o número do texto da pesquisa e ignora o que está dentro da URL", () => {
    expect(
      extractPhones("(11) 92137-6719 (https://wa.me/5511921376719 em bandeirapark.com.br/contato)"),
    ).toEqual([{ digits: "5511921376719", display: "(11) 92137-6719" }]);
  });

  it("acha os dois números quando a pesquisa achou dois", () => {
    const phones = extractPhones(
      "(11) 94780-9815 e (11) 97052-2110 (https://api.whatsapp.com/send?phone=5511947809815 e ...5511970522110 em yellowparking.com.br)",
    );
    expect(phones.map((p) => p.display)).toEqual(["(11) 94780-9815", "(11) 97052-2110"]);
  });

  it("não inventa número de 0800 nem de texto sem telefone", () => {
    expect(
      extractPhones("não encontrado (site só publica 0800 333 0014; Google Maps também 0800)"),
    ).toEqual([]);
    expect(extractPhones(null)).toEqual([]);
  });

  it("aceita número sem formatação e fixo de 8 dígitos", () => {
    expect(extractPhones("11987654321")[0].digits).toBe("5511987654321");
    expect(extractPhones("(11) 2345-6789")[0].display).toBe("(11) 2345-6789");
  });
});

describe("extractEmails", () => {
  it("tira o e-mail da nota e devolve em minúsculas, sem repetir", () => {
    expect(
      extractEmails("não encontrado no site (perfil Google lista Gileade@AirportPark.com.br)"),
    ).toEqual(["gileade@airportpark.com.br"]);
    expect(extractEmails("a@x.com.br e a@x.com.br")).toEqual(["a@x.com.br"]);
    expect(extractEmails("não encontrado")).toEqual([]);
  });
});

describe("prospectWhatsappUrl", () => {
  const phone = { digits: "5511921376719", display: "(11) 92137-6719" };

  it("abre a conversa com a mensagem sugerida já digitada", () => {
    expect(prospectWhatsappUrl(phone, "Oi, tudo bem?\nAqui é da Movepark.")).toBe(
      "https://wa.me/5511921376719?text=Oi%2C%20tudo%20bem%3F%0AAqui%20%C3%A9%20da%20Movepark.",
    );
  });

  it("sem mensagem abre só a conversa", () => {
    expect(prospectWhatsappUrl(phone, null)).toBe("https://wa.me/5511921376719");
    expect(prospectWhatsappUrl(phone, "  ")).toBe("https://wa.me/5511921376719");
  });
});

describe("contactNote", () => {
  it("mostra a nota quando ela diz algo além do valor", () => {
    const t = "contato@callpark.com.br (apenas no perfil Google/Exa; não confirmado no site)";
    expect(contactNote(t, ["contato@callpark.com.br"])).toBe(t);
  });

  it("some quando o texto é só o valor", () => {
    expect(contactNote("contato@x.com.br", ["contato@x.com.br"])).toBeNull();
    expect(contactNote("(11) 92137-6719", ["(11) 92137-6719"])).toBeNull();
  });
});
