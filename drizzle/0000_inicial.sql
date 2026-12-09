CREATE TYPE "public"."escopo" AS ENUM('pessoal', 'empresa');--> statement-breakpoint
CREATE TYPE "public"."modo_valor" AS ENUM('fixo', 'percentual');--> statement-breakpoint
CREATE TYPE "public"."status_lancamento" AS ENUM('pendente', 'pago');--> statement-breakpoint
CREATE TYPE "public"."tipo_lancamento" AS ENUM('despesa', 'receita');--> statement-breakpoint
CREATE TABLE "categorias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"cor" char(7) NOT NULL,
	"icone" text NOT NULL,
	"escopo" "escopo" NOT NULL,
	"tipo" "tipo_lancamento" DEFAULT 'despesa' NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"eh_reserva" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"documento" text,
	"contato" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"desde" date DEFAULT current_date NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lancamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" "tipo_lancamento" NOT NULL,
	"escopo" "escopo" NOT NULL,
	"competencia" char(7) NOT NULL,
	"data" date NOT NULL,
	"categoria_id" uuid,
	"cliente_id" uuid,
	"descricao" text NOT NULL,
	"quantidade" numeric(10, 2) DEFAULT 1 NOT NULL,
	"valor_unit_centavos" integer NOT NULL,
	"total_centavos" integer NOT NULL,
	"recorrencia_id" uuid,
	"editado_manualmente" boolean DEFAULT false NOT NULL,
	"status" "status_lancamento" DEFAULT 'pago' NOT NULL,
	"pago_em" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recorrencia_excecoes" (
	"recorrencia_id" uuid NOT NULL,
	"competencia" char(7) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recorrencias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" "tipo_lancamento" NOT NULL,
	"escopo" "escopo" NOT NULL,
	"categoria_id" uuid,
	"cliente_id" uuid,
	"descricao" text NOT NULL,
	"modo" "modo_valor" DEFAULT 'fixo' NOT NULL,
	"valor_centavos" integer DEFAULT 0 NOT NULL,
	"percentual_bp" integer,
	"dia" integer NOT NULL,
	"inicio" char(7) NOT NULL,
	"fim" char(7),
	"parcelas" integer,
	"ativa" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reserva_saidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"data" date NOT NULL,
	"valor_centavos" integer NOT NULL,
	"motivo" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "socios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"percentual_bp" integer NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"senha_hash" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_recorrencia_id_recorrencias_id_fk" FOREIGN KEY ("recorrencia_id") REFERENCES "public"."recorrencias"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencia_excecoes" ADD CONSTRAINT "recorrencia_excecoes_recorrencia_id_recorrencias_id_fk" FOREIGN KEY ("recorrencia_id") REFERENCES "public"."recorrencias"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencias" ADD CONSTRAINT "recorrencias_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencias" ADD CONSTRAINT "recorrencias_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "categorias_escopo_nome_uq" ON "categorias" USING btree ("escopo","nome");--> statement-breakpoint
CREATE UNIQUE INDEX "lancamentos_recorrencia_competencia_uq" ON "lancamentos" USING btree ("recorrencia_id","competencia");--> statement-breakpoint
CREATE INDEX "lancamentos_competencia_idx" ON "lancamentos" USING btree ("competencia","escopo");--> statement-breakpoint
CREATE UNIQUE INDEX "recorrencia_excecoes_uq" ON "recorrencia_excecoes" USING btree ("recorrencia_id","competencia");