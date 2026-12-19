import { Text } from "react-native";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { SellerDock } from "@/components/seller-dock";
import { StoreReviews } from "@/components/store-reviews";
import { Card, Page, PEDIU, s } from "@/components/pediu-page";

/**
 * The reviews customers left for the store, as they show on its page. The
 * store can report one (offensive, fake, personal data...) but never delete it:
 * the Pediu team decides.
 */
export default function SellerReviewsPage() {
  const { user } = useAuth();
  const store = trpc.pediu.stores.mine.useQuery(undefined, {
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  return (
    <Page title="Avaliações" eyebrow="SUA LOJA" dock={<SellerDock active="home" />}>
      <Card>
        <Text style={s.body}>
          Os clientes veem estas avaliações na página da loja. Se uma for ofensiva, falsa ou mostrar dados
          pessoais, toque em Denunciar: ela sai da sua tela e a equipe do Pediu analisa. A loja não apaga
          avaliações.
        </Text>
      </Card>
      {store.isLoading ? <Text style={s.muted}>Carregando...</Text> : null}
      {store.isError ? <Text style={{ color: PEDIU.danger }}>{store.error.message}</Text> : null}
      {store.isSuccess && !store.data ? <Text style={s.muted}>Esta conta ainda não tem uma loja.</Text> : null}
      {store.data ? (
        <StoreReviews storeId={store.data.id} limit={30} emptyText="Nenhuma avaliação com comentário ainda." />
      ) : null}
    </Page>
  );
}
