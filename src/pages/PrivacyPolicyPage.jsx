import React from 'react';
import { Database, Dumbbell, FileDown, ShieldCheck, Users } from 'lucide-react';
import { LegalPage } from '../components/legal/LegalPage';
import {
    PRIVACY_LAST_UPDATED_LABEL,
    PRIVACY_POLICY_VERSION
} from '../constants/legal';

const privacySections = [
    {
        title: 'Dados que o Vitalità usa',
        icon: <Database size={18} />,
        items: [
            'Conta: nome, e-mail e identificador do usuário autenticado.',
            'Perfil: peso, altura, idade, objetivo, gênero e meta semanal informados por você.',
            'Treinos: fichas, exercícios, séries, cargas, repetições, observações e histórico concluído.',
            'Relacionamento com personal: convites, vínculos ativos e treinos atribuídos, quando você usar esse modo.',
            'Estatísticas: totais, sequências, conquistas e agregados calculados a partir do histórico.'
        ]
    },
    {
        title: 'Finalidade',
        icon: <Dumbbell size={18} />,
        items: [
            'Salvar e recuperar seus treinos no app.',
            'Mostrar evolução, histórico, conquistas e metas semanais.',
            'Permitir vínculo opcional entre aluno e personal trainer.',
            'Melhorar estabilidade, segurança e performance do produto.'
        ]
    },
    {
        title: 'Compartilhamento',
        icon: <Users size={18} />,
        items: [
            'Se você aceitar vínculo com personal, esse profissional pode ver dados necessários para acompanhamento.',
            'O app não vende dados pessoais.',
            'Serviços técnicos como Firebase e Vercel hospedam autenticação, banco de dados e aplicação.',
            'O Sentry recebe relatórios de erro com dados técnicos (tela, versão, tipo de aparelho), sem nome, e-mail ou treinos.'
        ]
    },
    {
        title: 'Seus direitos',
        icon: <FileDown size={18} />,
        items: [
            'Você pode solicitar exportação dos seus dados em formato JSON.',
            'Você pode solicitar exclusão da conta e dos dados vinculados.',
            'Você pode revogar o compartilhamento com personal trainer quando esse fluxo estiver disponível na interface.'
        ]
    }
];

export default function PrivacyPolicyPage() {
    return (
        <LegalPage
            icon={<ShieldCheck size={24} />}
            version={PRIVACY_POLICY_VERSION}
            title="Política de Privacidade"
            intro="Esta política resume como o Vitalità trata dados pessoais no contexto de um app de estudo, portfólio e acompanhamento individual de treinos."
            updatedLabel={`Atualizada em ${PRIVACY_LAST_UPDATED_LABEL}.`}
            sections={privacySections}
            contactLead="Para dúvidas, exportação ou exclusão de dados, use o e-mail"
        />
    );
}
