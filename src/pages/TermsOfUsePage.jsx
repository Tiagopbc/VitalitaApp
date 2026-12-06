import React from 'react';
import { Dumbbell, FileText, ShieldAlert, UserCheck } from 'lucide-react';
import { LegalPage } from '../components/legal/LegalPage';
import {
    LEGAL_LAST_UPDATED_LABEL,
    TERMS_OF_USE_VERSION
} from '../constants/legal';

const termsSections = [
    {
        title: 'Uso do aplicativo',
        icon: <Dumbbell size={18} />,
        items: [
            'O Vitalità ajuda a registrar treinos, histórico, metas, carga e evolução.',
            'As informações do app não substituem orientação médica, fisioterapêutica ou profissional especializada.',
            'Você é responsável por usar o app de acordo com sua condição física e limites.'
        ]
    },
    {
        title: 'Conta e dados',
        icon: <UserCheck size={18} />,
        items: [
            'Você deve manter suas credenciais em segurança.',
            'Dados de treino e perfil são usados para entregar as funcionalidades do app.',
            'O modo personal só deve ser usado com consentimento entre aluno e treinador.'
        ]
    },
    {
        title: 'Limitações',
        icon: <ShieldAlert size={18} />,
        items: [
            'Este projeto é mantido como estudo e portfólio, sem garantia de disponibilidade contínua.',
            'Mudanças técnicas podem ocorrer para melhorar segurança, desempenho e experiência.',
            'Funcionalidades experimentais podem ser ajustadas ou removidas.'
        ]
    }
];

export default function TermsOfUsePage() {
    return (
        <LegalPage
            icon={<FileText size={24} />}
            version={TERMS_OF_USE_VERSION}
            title="Termos de Uso"
            intro="Estes termos definem o uso esperado do Vitalità como diário inteligente de treinos, projeto de estudo e peça de portfólio profissional."
            updatedLabel={`Atualizados em ${LEGAL_LAST_UPDATED_LABEL}.`}
            sections={termsSections}
            contactLead="Dúvidas sobre estes termos podem ser enviadas para"
        />
    );
}
