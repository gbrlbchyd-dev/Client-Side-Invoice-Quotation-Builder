<script setup lang="ts">
import { ref } from 'vue';
import { useAccessibleValidation } from '../../composables/useAccessibleValidation';
import BusinessProfileSection from './BusinessProfileSection.vue';
import ClientInfoSection from './ClientInfoSection.vue';
import DocumentMetaSection from './DocumentMetaSection.vue';
import LineItemsSection from './LineItemsSection.vue';
import PaymentDetailsSection from './PaymentDetailsSection.vue';
import TaxDiscountNotesSection from './TaxDiscountNotesSection.vue';
import TemplateCustomizer from './TemplateCustomizer.vue';

const emit = defineEmits<{
  openClients: [];
}>();

const formRef = ref<HTMLFormElement | null>(null);
const { liveAnnouncement } = useAccessibleValidation(formRef);
</script>

<template>
  <form
    ref="formRef"
    novalidate
    aria-label="Invoice and quotation editor"
    class="editor-sheet px-5 sm:px-7 py-1"
    @submit.prevent
  >
    <div aria-live="polite" class="sr-only">{{ liveAnnouncement }}</div>

    <DocumentMetaSection />
    <BusinessProfileSection />
    <ClientInfoSection @open-clients="emit('openClients')" />
    <LineItemsSection />
    <TaxDiscountNotesSection />
    <PaymentDetailsSection />
    <TemplateCustomizer />
  </form>
</template>
