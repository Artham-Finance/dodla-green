// Register a master supplier now opens as a sheet over the Master suppliers
// report (components/staff/forms.tsx). Older links land there with it open.
import { Redirect } from 'expo-router';

export default function NewSupplier() {
  return <Redirect href={{ pathname: '/reports/suppliers', params: { form: 'new' } }} />;
}
