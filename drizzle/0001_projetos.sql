CREATE TYPE "public"."tipo_participante" AS ENUM('empresa', 'terceiro');--> statement-breakpoint
CREATE TABLE "projeto_participantes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"tipo" "tipo_participante" NOT NULL,
	"percentual_bp" integer NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projetos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"cor" char(7) NOT NULL,
	"icone" text NOT NULL,
	"inicio" char(7) NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "repasses_pagos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"participante_id" uuid NOT NULL,
	"competencia" char(7) NOT NULL,
	"valor_centavos" integer NOT NULL,
	"pago_em" date NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "projeto_id" uuid;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD COLUMN "projeto_id" uuid;--> statement-breakpoint
ALTER TABLE "recorrencias" ADD COLUMN "projeto_id" uuid;--> statement-breakpoint
ALTER TABLE "socios" ADD COLUMN "usuario_id" uuid;--> statement-breakpoint
ALTER TABLE "projeto_participantes" ADD CONSTRAINT "projeto_participantes_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repasses_pagos" ADD CONSTRAINT "repasses_pagos_participante_id_projeto_participantes_id_fk" FOREIGN KEY ("participante_id") REFERENCES "public"."projeto_participantes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "repasses_pagos_participante_competencia_uq" ON "repasses_pagos" USING btree ("participante_id","competencia");--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencias" ADD CONSTRAINT "recorrencias_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "socios" ADD CONSTRAINT "socios_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;